from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from pydantic import BaseModel
from typing import Optional
import io
import base64
import math

from auth import get_user_id

router = APIRouter()


# ─────────────────────────────────────────────────────────────────────────────
# Image quality check  (Pillow + numpy — no API)
# ─────────────────────────────────────────────────────────────────────────────

def _check_image_quality(image_bytes: bytes) -> dict:
    from PIL import Image
    import numpy as np

    img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    arr = np.array(img)
    issues = []

    w, h = img.size
    if w < 200 or h < 200:
        issues.append(f"Image too small ({w}×{h}px). Use at least 200×200.")

    # Blur — Laplacian variance
    gray = np.mean(arr, axis=2).astype(np.float32)
    lap = (
        gray[:-2, 1:-1] + gray[2:, 1:-1] + gray[1:-1, :-2] + gray[1:-1, 2:]
        - 4 * gray[1:-1, 1:-1]
    )
    blur_score = float(np.var(lap))
    if blur_score < 80:
        issues.append("Image appears blurry. Hold the camera steady and ensure good focus.")

    brightness = float(np.mean(arr))
    if brightness < 40:
        issues.append("Image is too dark. Move to a brighter area or turn on more lights.")
    elif brightness > 230:
        issues.append("Image is overexposed. Reduce direct light or move away from bright windows.")

    channel_stds = [float(np.std(arr[:, :, c])) for c in range(3)]
    if max(channel_stds) < 8:
        issues.append("Image has very little colour variation. Make sure clothing is visible.")

    ratio = max(w, h) / max(min(w, h), 1)
    if ratio > 5:
        issues.append("Unusual aspect ratio. Try a more square crop that shows the full garment.")

    blur_norm   = min(blur_score / 500, 1.0) * 40
    bright_norm = (1 - abs(brightness - 135) / 135) * 30
    var_norm    = min(max(channel_stds) / 50, 1.0) * 20
    res_norm    = min((w * h) / (800 * 800), 1.0) * 10
    score = round(blur_norm + bright_norm + var_norm + res_norm, 1)

    return {"ok": len(issues) == 0, "issues": issues, "score": score}


# ─────────────────────────────────────────────────────────────────────────────
# Background removal  (rembg — local ONNX model, no API)
# ─────────────────────────────────────────────────────────────────────────────

def _remove_background(image_bytes: bytes) -> bytes:
    from rembg import remove
    from PIL import Image

    result = remove(image_bytes)
    img = Image.open(io.BytesIO(result)).convert("RGBA")
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


# ─────────────────────────────────────────────────────────────────────────────
# Colour extraction  (Pillow + numpy — no API)
# ─────────────────────────────────────────────────────────────────────────────

# Named-colour reference table  (R, G, B)
_NAMED_COLORS: list[tuple[str, tuple[int, int, int]]] = [
    ("Black",   (20,  20,  20)),
    ("White",   (240, 240, 240)),
    ("Gray",    (150, 150, 150)),
    ("Beige",   (212, 197, 185)),
    ("Brown",   (139, 90,  43)),
    ("Pink",    (248, 192, 200)),
    ("Red",     (220, 38,  38)),
    ("Orange",  (249, 115, 22)),
    ("Yellow",  (251, 191, 36)),
    ("Green",   (16,  185, 129)),
    ("Blue",    (59,  130, 246)),
    ("Navy",    (30,  58,  138)),
    ("Purple",  (168, 85,  247)),
    ("Lavender",(196, 181, 253)),
    ("Teal",    (20,  184, 166)),
    ("Cream",   (255, 253, 208)),
]

def _nearest_color_name(r: int, g: int, b: int) -> str:
    best, best_dist = "Unknown", float("inf")
    for name, (nr, ng, nb) in _NAMED_COLORS:
        d = math.sqrt((r - nr) ** 2 + (g - ng) ** 2 + (b - nb) ** 2)
        if d < best_dist:
            best_dist, best = d, name
    return best


def _extract_colors(image_bytes: bytes, n: int = 3) -> list[str]:
    """
    Extract the top-N dominant colours using k-means clustering on pixels.
    Pure Pillow + numpy — no external API.
    """
    from PIL import Image
    import numpy as np

    img = Image.open(io.BytesIO(image_bytes)).convert("RGB")

    # If the image has an alpha channel (PNG after bg removal), mask out transparent pixels
    img_rgba = Image.open(io.BytesIO(image_bytes)).convert("RGBA")
    arr_rgba = np.array(img_rgba)
    alpha = arr_rgba[:, :, 3]
    arr_rgb = arr_rgba[:, :, :3]

    # Keep only pixels that are mostly opaque (alpha > 128)
    mask = alpha > 128
    pixels = arr_rgb[mask].reshape(-1, 3).astype(np.float32)

    if len(pixels) < 10:
        # Fall back to all pixels if nothing survives the mask
        arr = np.array(img).reshape(-1, 3).astype(np.float32)
        pixels = arr

    # Simple k-means (max 20 iterations)
    k = min(n, len(pixels))
    rng = np.random.default_rng(42)
    centres = pixels[rng.choice(len(pixels), k, replace=False)]

    for _ in range(20):
        dists = np.linalg.norm(pixels[:, None, :] - centres[None, :, :], axis=2)
        labels = np.argmin(dists, axis=1)
        new_centres = np.array([
            pixels[labels == j].mean(axis=0) if (labels == j).any() else centres[j]
            for j in range(k)
        ])
        if np.allclose(centres, new_centres, atol=1.0):
            break
        centres = new_centres

    # Sort clusters by size (largest first)
    counts = [(labels == j).sum() for j in range(k)]
    order = sorted(range(k), key=lambda j: counts[j], reverse=True)

    seen: set[str] = set()
    names: list[str] = []
    for j in order:
        r, g, b = centres[j].astype(int)
        name = _nearest_color_name(int(r), int(g), int(b))
        if name not in seen:
            seen.add(name)
            names.append(name)

    return names or ["Unknown"]


# ─────────────────────────────────────────────────────────────────────────────
# Category classification  (aspect ratio + shape heuristics — no API)
# ─────────────────────────────────────────────────────────────────────────────

def _classify_category(image_bytes: bytes) -> tuple[str, str]:
    """
    Heuristically classify clothing category from image shape/aspect ratio.
    Returns (category, subCategory).

    Logic:
    - Very tall images (ratio > 1.8) → likely a dress or full-body shot
    - Wide images (ratio < 0.8) → bottoms / pants laid flat
    - Square-ish → could be top, shoes, or accessory
    We combine aspect ratio with crude colour/texture zones.
    """
    from PIL import Image
    import numpy as np

    img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    w, h = img.size
    ratio = h / max(w, 1)  # > 1 means taller than wide

    arr = np.array(img.resize((64, 64)))

    # Split image into top and bottom halves
    top_half    = arr[:32, :, :]
    bottom_half = arr[32:, :, :]

    top_brightness    = float(np.mean(top_half))
    bottom_brightness = float(np.mean(bottom_half))

    # Rough heuristic: darker bottom half often means shoes/dark bottoms
    bottom_is_dark = bottom_brightness < 80

    if ratio > 1.8:
        return ("Dress", "Maxi Dress" if ratio > 2.4 else "Midi Dress")

    if ratio > 1.3:
        # Tall but not full-length — likely a top or outerwear
        if bottom_is_dark:
            return ("Outerwear", "Jacket")
        return ("Top", "Shirt")

    if ratio < 0.75:
        # Wider than tall — bottoms laid flat, or shoes from the side
        if bottom_brightness < 70:
            return ("Shoes", "Sneakers")
        return ("Bottom", "Jeans")

    # Square-ish: could be bag, accessory, shoes, or folded top
    brightness = float(np.mean(arr))
    if brightness < 60:
        return ("Shoes", "Boots")
    if brightness > 200:
        return ("Accessory", "Scarf")

    return ("Top", "T-Shirt")


# ─────────────────────────────────────────────────────────────────────────────
# Pattern detection  (texture variance — no API)
# ─────────────────────────────────────────────────────────────────────────────

def _detect_pattern(image_bytes: bytes) -> str:
    from PIL import Image
    import numpy as np

    img = Image.open(io.BytesIO(image_bytes)).convert("RGB").resize((128, 128))
    arr = np.array(img).astype(np.float32)

    # Variance per channel — high variance = likely patterned
    channel_vars = [float(np.var(arr[:, :, c])) for c in range(3)]
    avg_var = sum(channel_vars) / 3

    # Check for horizontal or vertical bands (stripes)
    row_means = arr.mean(axis=(1, 2))
    col_means = arr.mean(axis=(0, 2))
    row_var = float(np.var(row_means))
    col_var = float(np.var(col_means))

    if avg_var < 200:
        return "Solid"
    if row_var > 300 or col_var > 300:
        return "Striped"
    if avg_var > 2000:
        return "Floral"
    if avg_var > 800:
        return "Graphic"
    return "Patterned"


# ─────────────────────────────────────────────────────────────────────────────
# Season inference  (dominant colour heuristics — no API)
# ─────────────────────────────────────────────────────────────────────────────

_SEASON_COLOR_MAP: dict[str, list[str]] = {
    "Summer": ["White", "Yellow", "Orange", "Pink", "Lavender", "Cream", "Teal"],
    "Winter": ["Black", "Navy", "Gray", "Brown", "Purple"],
    "Spring": ["Pink", "Lavender", "Green", "Beige", "Cream", "Yellow"],
    "Autumn": ["Brown", "Orange", "Red", "Beige", "Green"],
}

def _infer_seasons(colors: list[str]) -> list[str]:
    scores: dict[str, int] = {s: 0 for s in _SEASON_COLOR_MAP}
    for color in colors:
        for season, palette in _SEASON_COLOR_MAP.items():
            if color in palette:
                scores[season] += 1
    seasons = [s for s, sc in scores.items() if sc > 0]
    return seasons if seasons else ["Spring", "Summer", "Autumn", "Winter"]


# ─────────────────────────────────────────────────────────────────────────────
# Occasion inference  (category + colour heuristics — no API)
# ─────────────────────────────────────────────────────────────────────────────

def _infer_occasions(category: str, colors: list[str]) -> list[str]:
    formal_colors = {"Black", "Navy", "Gray", "White"}
    casual_colors = {"Blue", "Green", "Pink", "Yellow", "Orange", "Teal"}
    sport_cats    = {"Shoes"}
    formal_cats   = {"Outerwear"}

    occasions: set[str] = {"Casual"}

    if category in formal_cats or any(c in formal_colors for c in colors):
        occasions.add("Formal")
        occasions.add("Work")

    if any(c in casual_colors for c in colors):
        occasions.add("Casual")

    if category == "Dress":
        occasions.update({"Party", "Casual"})

    return sorted(occasions)


# ─────────────────────────────────────────────────────────────────────────────
# Full clothing analysis  (pure Python — no API)
# ─────────────────────────────────────────────────────────────────────────────

def _analyze_clothing(image_bytes: bytes) -> dict:
    colors   = _extract_colors(image_bytes, n=3)
    category, sub_category = _classify_category(image_bytes)
    pattern  = _detect_pattern(image_bytes)
    seasons  = _infer_seasons(colors)
    occasions = _infer_occasions(category, colors)

    primary_color = colors[0] if colors else "Unknown"
    name = f"{primary_color} {sub_category}"

    # Simple fit guess from aspect ratio
    from PIL import Image
    img = Image.open(io.BytesIO(image_bytes))
    w, h = img.size
    ratio = h / max(w, 1)
    fit = "Oversized" if ratio > 2.0 else "Regular"

    notes = (
        f"{pattern} {sub_category.lower()} in {', '.join(colors[:2]).lower()}. "
        f"Great for {occasions[0].lower()} wear."
    )

    return {
        "name": name,
        "category": category,
        "subCategory": sub_category,
        "colors": colors,
        "pattern": pattern,
        "material": "",          # not detectable from pixels alone without a trained model
        "seasons": seasons,
        "occasions": occasions,
        "fit": fit,
        "notes": notes,
    }


# ─────────────────────────────────────────────────────────────────────────────
# Request / response models
# ─────────────────────────────────────────────────────────────────────────────

class AnalyzeRequest(BaseModel):
    imageUrl: Optional[str] = None
    imageBase64: Optional[str] = None


# ─────────────────────────────────────────────────────────────────────────────
# Endpoints
# ─────────────────────────────────────────────────────────────────────────────

@router.post("/analyze")
def analyze(req: AnalyzeRequest, user_id: str = Depends(get_user_id)):
    """Analyze a clothing image (URL or base64) and return detected attributes."""
    if not req.imageUrl and not req.imageBase64:
        return {"success": False, "item": {}}

    if req.imageBase64:
        image_bytes = base64.b64decode(req.imageBase64)
    elif req.imageUrl:
        import httpx
        resp = httpx.get(req.imageUrl, timeout=15, follow_redirects=True)
        if resp.status_code != 200:
            raise HTTPException(status_code=400, detail="Could not fetch image from URL")
        image_bytes = resp.content
    else:
        return {"success": False, "item": {}}

    item = _analyze_clothing(image_bytes)
    return {"success": True, "item": item}


@router.post("/check-quality")
async def check_quality(
    file: UploadFile = File(...),
    user_id: str = Depends(get_user_id),
):
    """Check whether an uploaded clothing photo is good enough to process."""
    image_bytes = await file.read()
    result = _check_image_quality(image_bytes)
    return {"success": True, **result}


@router.post("/remove-bg")
async def remove_bg(
    file: UploadFile = File(...),
    user_id: str = Depends(get_user_id),
):
    """
    Remove the background from a clothing image.
    Uses rembg (local ONNX model — no API key, no internet call).
    Returns base64-encoded PNG with transparent background.
    """
    image_bytes = await file.read()

    quality = _check_image_quality(image_bytes)
    if not quality["ok"] and quality["score"] < 20:
        raise HTTPException(
            status_code=422,
            detail={
                "message": "Image quality too low for processing.",
                "issues": quality["issues"],
                "score": quality["score"],
            },
        )

    processed = _remove_background(image_bytes)
    result_b64 = base64.b64encode(processed).decode()
    return {
        "success": True,
        "imageBase64": result_b64,
        "mimeType": "image/png",
        "quality": quality,
    }


@router.post("/upload-and-analyze")
async def upload_and_analyze(
    file: UploadFile = File(...),
    user_id: str = Depends(get_user_id),
):
    """
    All-in-one endpoint for the Add Clothes flow:
      1. Check image quality          (Pillow + numpy)
      2. Remove background            (rembg — local ONNX)
      3. Analyze clothing attributes  (Pillow + numpy — pure Python)

    No external APIs required.
    """
    image_bytes = await file.read()

    # Step 1 — quality gate
    quality = _check_image_quality(image_bytes)

    # Step 2 — background removal
    try:
        processed_bytes = _remove_background(image_bytes)
    except Exception:
        processed_bytes = image_bytes  # fall back to original on rembg failure

    processed_b64 = base64.b64encode(processed_bytes).decode()

    # Step 3 — clothing analysis on the bg-removed image
    item = _analyze_clothing(processed_bytes)

    return {
        "success": True,
        "quality": quality,
        "processedImageBase64": processed_b64,
        "mimeType": "image/png",
        "item": item,
    }
