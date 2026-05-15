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
# Person & non-clothing object detection — YOLOv8-nano (local ONNX, no API)
# Returns (rejected: bool, message: str)
# ─────────────────────────────────────────────────────────────────────────────

_yolo_model = None

def _get_yolo_model():
    global _yolo_model
    if _yolo_model is None:
        from ultralytics import YOLO
        _yolo_model = YOLO("yolov8n.pt")
    return _yolo_model


# COCO classes that are NOT clothing items — anything here triggers rejection
_PERSON_CLASSES = {0}  # 'person'
_NON_CLOTHING_CLASSES = {
    # person
    0,
    # animals
    14, 15, 16, 17, 18, 19, 20, 21, 22, 23,
    # vehicles
    1, 2, 3, 4, 5, 6, 7, 8,
    # furniture / household
    56, 57, 58, 59, 60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72,
    # electronics
    62, 63, 64, 65, 66, 67,
    # food / kitchen
    39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55,
    # sports / outdoor
    29, 30, 31, 32, 33, 34, 35, 36, 37, 38,
    # other objects
    73, 74, 75, 76, 77, 78, 79,
}


def _check_for_person(image_bytes: bytes) -> tuple[bool, str]:
    """
    Use YOLOv8-nano to detect people (full body, half body, face, hand, etc.)
    and non-clothing objects. Rejects if any person or non-clothing object
    is detected with confidence >= 0.35.
    """
    from PIL import Image
    import numpy as np

    try:
        img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    except Exception:
        return False, ""

    model = _get_yolo_model()
    results = model.predict(img, conf=0.35, verbose=False)

    if not results or len(results) == 0:
        return False, ""

    detections = results[0].boxes
    if detections is None or len(detections) == 0:
        return False, ""

    detected_classes = set(int(c) for c in detections.cls.tolist())

    # Check for person first (priority message)
    if detected_classes & _PERSON_CLASSES:
        return True, (
            "This photo contains a person. "
            "Please upload a photo of the clothing item only — "
            "laid flat on a surface or on a hanger, with no one wearing it."
        )

    # Check for any non-clothing object
    non_clothing = detected_classes & _NON_CLOTHING_CLASSES
    if non_clothing:
        # Get human-readable names for the detected objects
        names = results[0].names
        obj_names = [names.get(c, "object") for c in non_clothing]
        unique_names = list(set(obj_names))[:3]
        return True, (
            f"This photo contains non-clothing items ({', '.join(unique_names)}). "
            "Please upload a photo showing only the clothing item."
        )

    return False, ""


# ─────────────────────────────────────────────────────────────────────────────
# Multi-item detection — checks if more than one clothing item is in the image
# Returns (multiple_items: bool, message: str)
# ─────────────────────────────────────────────────────────────────────────────

def _check_for_multiple_items(processed_bytes: bytes) -> tuple[bool, str]:
    """
    After bg removal, check whether the foreground contains more than one
    disconnected clothing item by finding gaps in the vertical alpha profile.

    Works on a downsampled image (128px wide) for speed. Looks for a clear
    horizontal gap (band of transparent rows) that splits the garment into
    two distinct vertical regions — typical when tops + bottoms are both present.
    """
    from PIL import Image
    import numpy as np

    _bilinear = getattr(getattr(Image, "Resampling", None), "BILINEAR", None) or Image.BILINEAR
    try:
        img = Image.open(io.BytesIO(processed_bytes)).convert("RGBA")
        # Downsample for speed
        target_w = 128
        scale = target_w / max(img.width, 1)
        if scale < 1.0:
            img = img.resize((target_w, int(img.height * scale)), _bilinear)
    except Exception:
        return False, ""

    arr = np.array(img)
    alpha = arr[:, :, 3]
    h, w = alpha.shape
    total = h * w

    opaque = alpha > 30
    coverage = opaque.sum() / total
    if coverage < 0.05:
        return False, ""

    # Row density: fraction of opaque pixels per row
    row_density = opaque.sum(axis=1) / w  # shape (h,)

    # Find rows that are nearly empty (< 5% opaque) — these are potential gaps
    gap_rows = row_density < 0.05

    # Find contiguous opaque regions (blobs) separated by gap bands
    in_blob = False
    blobs: list[int] = []  # heights of each blob in rows
    current_blob = 0

    for row_is_gap in gap_rows:
        if not row_is_gap:
            in_blob = True
            current_blob += 1
        else:
            if in_blob and current_blob > 0:
                blobs.append(current_blob)
                current_blob = 0
                in_blob = False

    if in_blob and current_blob > 0:
        blobs.append(current_blob)

    # Count blobs that are each at least 15% of the image height
    significant = [b for b in blobs if b >= h * 0.15]

    if len(significant) >= 2:
        return True, (
            "This photo appears to contain more than one clothing item. "
            "Please upload one item per photo (e.g. tops and bottoms separately)."
        )

    return False, ""


# ─────────────────────────────────────────────────────────────────────────────
# Garment visibility check — ensures the full garment is visible
# Returns (ok, message) where message is shown to user on failure
# ─────────────────────────────────────────────────────────────────────────────

def _check_garment_visibility(image_bytes: bytes) -> tuple[bool, str]:
    """
    After bg removal, check whether enough of the garment is visible.
    Rules:
    - Garment pixels (non-transparent) must cover at least 8% of the image
    - Garment must not be heavily cropped at top, bottom, left, or right edges
    """
    from PIL import Image
    import numpy as np

    try:
        img = Image.open(io.BytesIO(image_bytes)).convert("RGBA")
    except Exception:
        return True, ""  # can't check, pass through

    arr = np.array(img)
    alpha = arr[:, :, 3]
    h, w = alpha.shape

    opaque = alpha > 30
    coverage = opaque.sum() / (h * w)

    if coverage < 0.08:
        return False, (
            "The clothing item is barely visible or the background wasn't removed properly. "
            "Please retake the photo against a plain, light background."
        )

    # Check edge cropping — top, bottom, left, right
    edge_rows = max(1, int(h * 0.05))
    edge_cols = max(1, int(w * 0.05))
    top_coverage    = opaque[:edge_rows, :].sum() / (edge_rows * w)
    bottom_coverage = opaque[-edge_rows:, :].sum() / (edge_rows * w)
    left_coverage   = opaque[:, :edge_cols].sum() / (h * edge_cols)
    right_coverage  = opaque[:, -edge_cols:].sum() / (h * edge_cols)

    if top_coverage > 0.45:
        return False, (
            "The top of the garment appears to be cut off. "
            "Please step back and make sure the full item is visible in the frame."
        )

    if bottom_coverage > 0.45:
        return False, (
            "The bottom of the garment appears to be cut off. "
            "Please step back and make sure the full item is visible in the frame."
        )

    if left_coverage > 0.50:
        return False, (
            "The left side of the garment appears to be cut off. "
            "Please step back and centre the item in the frame."
        )

    if right_coverage > 0.50:
        return False, (
            "The right side of the garment appears to be cut off. "
            "Please step back and centre the item in the frame."
        )

    # Check if garment is centred — bounding box should be reasonably centred
    rows_with_garment = np.any(opaque, axis=1)
    if rows_with_garment.any():
        first_row = np.argmax(rows_with_garment)
        last_row  = h - 1 - np.argmax(rows_with_garment[::-1])
        garment_h = last_row - first_row
        if garment_h < h * 0.30:
            return False, (
                "The garment looks too small or distant in the photo. "
                "Move closer so the clothing fills most of the frame."
            )

    return True, ""


# ─────────────────────────────────────────────────────────────────────────────
# Background removal  (rembg — local ONNX model, no API)
# ─────────────────────────────────────────────────────────────────────────────

def _remove_background(image_bytes: bytes) -> bytes:
    from rembg import remove, new_session
    from PIL import Image

    session = new_session("u2net")
    result = remove(image_bytes, session=session)
    img = Image.open(io.BytesIO(result)).convert("RGBA")
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


# ─────────────────────────────────────────────────────────────────────────────
# Colour extraction  (Pillow + numpy — no API)
# ─────────────────────────────────────────────────────────────────────────────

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
    from PIL import Image
    import numpy as np

    img_rgba = Image.open(io.BytesIO(image_bytes)).convert("RGBA")
    arr_rgba = np.array(img_rgba)
    alpha = arr_rgba[:, :, 3]
    arr_rgb = arr_rgba[:, :, :3]

    mask = alpha > 128
    pixels = arr_rgb[mask].reshape(-1, 3).astype(np.float32)

    if len(pixels) < 10:
        img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
        arr = np.array(img).reshape(-1, 3).astype(np.float32)
        pixels = arr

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
# Improved category classification using bg-removed image shape + texture
# ─────────────────────────────────────────────────────────────────────────────

def _classify_category(image_bytes: bytes) -> tuple[str, str]:
    """
    Classify clothing category from a bg-removed (RGBA) image.

    Strategy:
    1. Compute the tight bounding box of opaque pixels → real garment shape
    2. Bounding-box aspect ratio:
       - Very tall  (ratio > 1.8) → Dresses
       - Tall-ish   (ratio > 1.1) → Tops or Outerwear
       - Wide/short (ratio < 0.7) → Bottoms laid flat, or Shoes
       - Square-ish → could be Tops, Bags, Accessories, Shoes
    3. Vertical centre-of-mass: is most of the garment mass in top or bottom half?
    4. Edge density (fabric texture) to distinguish tops vs outerwear vs accessories
    """
    from PIL import Image
    import numpy as np

    img = Image.open(io.BytesIO(image_bytes)).convert("RGBA")
    arr = np.array(img)
    alpha = arr[:, :, 3]
    rgb   = arr[:, :, :3]
    h, w  = alpha.shape

    opaque = alpha > 30

    # ── Tight bounding box ──────────────────────────────────────
    rows = np.any(opaque, axis=1)
    cols = np.any(opaque, axis=0)

    if not rows.any():
        # No garment found — fall back to full-image heuristic
        return ("Top", "T-Shirt")

    r_min, r_max = int(np.argmax(rows)), int(h - 1 - np.argmax(rows[::-1]))
    c_min, c_max = int(np.argmax(cols)), int(w - 1 - np.argmax(cols[::-1]))
    g_h = max(r_max - r_min, 1)
    g_w = max(c_max - c_min, 1)
    ratio = g_h / g_w  # > 1 means taller than wide

    # ── Colour of garment pixels ────────────────────────────────
    garment_pixels = rgb[opaque]
    avg_brightness = float(garment_pixels.mean()) if len(garment_pixels) else 128.0

    # Vertical centre of mass (normalised 0=top, 1=bottom)
    row_counts  = opaque.sum(axis=1).astype(float)
    row_indices = np.arange(h, dtype=float)
    total_mass  = row_counts.sum()
    vcm = float((row_counts * row_indices).sum() / total_mass) / h if total_mass > 0 else 0.5

    # ── Texture / edge density in bounding box ──────────────────
    roi_gray = garment_pixels.mean(axis=1) if len(garment_pixels) else np.array([128.0])
    pixel_var = float(np.var(roi_gray))

    # ── Silhouette width variance (captures flare of skirts vs tube of tops) ──
    # How much does the width of the garment vary row to row?
    opaque_in_bbox = opaque[r_min:r_max+1, c_min:c_max+1]
    row_widths = opaque_in_bbox.sum(axis=1).astype(float)
    width_cv = float(np.std(row_widths) / (row_widths.mean() + 1e-6))

    # ── Width bottom-vs-top ratio (flared = skirt, narrow = pants/jeans) ──
    third = max(1, g_h // 3)
    top_w    = float(opaque_in_bbox[:third, :].sum(axis=1).mean() + 1e-6)
    bottom_w = float(opaque_in_bbox[-third:, :].sum(axis=1).mean() + 1e-6)
    flare_ratio = bottom_w / top_w

    # ── Decision tree ───────────────────────────────────────────

    # Very dark, low texture → likely Shoes (boots/sneakers)
    if avg_brightness < 55 and ratio < 0.9:
        return ("Shoes", "Boots" if ratio > 0.5 else "Sneakers")

    # Very wide and short → Shoes (side view) or flat-laid bottoms
    if ratio < 0.65:
        if avg_brightness < 80:
            return ("Shoes", "Sneakers")
        return ("Bottoms", "Jeans")

    # Very tall → full-length garment
    if ratio > 1.9:
        if flare_ratio > 1.3:
            return ("Dresses", "Maxi")
        return ("Dresses", "Midi")

    # Tall-ish (1.3–1.9) → top or dress depending on flare
    if ratio > 1.3:
        if flare_ratio > 1.5:
            return ("Dresses", "Mini")
        # Dark outerwear
        if avg_brightness < 80 and pixel_var > 500:
            return ("Outerwear", "Jacket")
        return ("Tops", "Shirt")

    # Moderately tall (0.9–1.3) — the tricky zone
    if ratio > 0.9:
        # Skirt: flared silhouette, vcm in lower half
        if flare_ratio > 1.4 and vcm > 0.5:
            return ("Bottoms", "Skirt")
        # Pants/jeans: two-column silhouette (high width variance = leg gap)
        if width_cv > 0.3 and vcm > 0.5:
            return ("Bottoms", "Jeans")
        # Bag: compact, low height, vcm centred
        if ratio < 1.05 and avg_brightness > 60 and pixel_var < 800:
            return ("Bags", "Handbag")
        # Outerwear if quite dark and varied
        if avg_brightness < 80:
            return ("Outerwear", "Jacket")
        # Default: top
        return ("Tops", "Blouse")

    # Square-ish (0.7–0.9) → shoe, bag, or accessory
    if avg_brightness < 60:
        return ("Shoes", "Boots")
    if pixel_var < 300:
        return ("Accessories", "Jewelry")
    return ("Bags", "Handbag")


# ─────────────────────────────────────────────────────────────────────────────
# Pattern detection
# ─────────────────────────────────────────────────────────────────────────────

def _detect_pattern(image_bytes: bytes) -> str:
    from PIL import Image
    import numpy as np

    img = Image.open(io.BytesIO(image_bytes)).convert("RGB").resize((128, 128))
    arr = np.array(img).astype(np.float32)

    channel_vars = [float(np.var(arr[:, :, c])) for c in range(3)]
    avg_var = sum(channel_vars) / 3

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
# Season inference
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
# Occasion inference
# ─────────────────────────────────────────────────────────────────────────────

def _infer_occasions(category: str, colors: list[str]) -> list[str]:
    formal_colors = {"Black", "Navy", "Gray", "White"}
    casual_colors = {"Blue", "Green", "Pink", "Yellow", "Orange", "Teal"}

    occasions: set[str] = {"Casual"}

    if category in {"Outerwear"} or any(c in formal_colors for c in colors):
        occasions.add("Formal")
        occasions.add("Work/Office")

    if any(c in casual_colors for c in colors):
        occasions.add("Casual")

    if category == "Dresses":
        occasions.update({"Party", "Casual", "Date Night"})

    return sorted(occasions)


# ─────────────────────────────────────────────────────────────────────────────
# Full clothing analysis — operates on bg-removed PNG bytes
# ─────────────────────────────────────────────────────────────────────────────

def _analyze_clothing(image_bytes: bytes) -> dict:
    colors   = _extract_colors(image_bytes, n=3)
    category, sub_category = _classify_category(image_bytes)
    pattern  = _detect_pattern(image_bytes)
    seasons  = _infer_seasons(colors)
    occasions = _infer_occasions(category, colors)

    primary_color = colors[0] if colors else "Unknown"
    name = f"{primary_color} {sub_category}"

    from PIL import Image
    img = Image.open(io.BytesIO(image_bytes)).convert("RGBA")
    arr_alpha = __import__("numpy").array(img)[:, :, 3]
    rows = __import__("numpy").any(arr_alpha > 30, axis=1)
    if rows.any():
        import numpy as np
        r_min = int(np.argmax(rows))
        r_max = int(arr_alpha.shape[0] - 1 - np.argmax(rows[::-1]))
        g_h = r_max - r_min
        w = arr_alpha.shape[1]
        fit = "Oversized" if g_h / max(w, 1) > 2.0 else "Regular"
    else:
        fit = "Regular"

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
        "material": "",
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
    """Analyze a clothing image (URL or base64). Removes bg before analysis."""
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

    # Remove bg before analysis so classifier sees garment shape, not background
    try:
        processed_bytes = _remove_background(image_bytes)
    except Exception:
        processed_bytes = image_bytes

    item = _analyze_clothing(processed_bytes)
    processed_b64 = base64.b64encode(processed_bytes).decode()
    return {"success": True, "item": item, "processedImageBase64": processed_b64, "mimeType": "image/png"}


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
    Returns base64-encoded PNG with transparent background.
    Also checks garment visibility and warns if item is not fully in frame.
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

    try:
        processed = _remove_background(image_bytes)
    except Exception as exc:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Background removal failed: {exc}")

    visibility_ok, visibility_msg = _check_garment_visibility(processed)

    result_b64 = base64.b64encode(processed).decode()
    return {
        "success": True,
        "imageBase64": result_b64,
        "mimeType": "image/png",
        "quality": quality,
        "visibilityOk": visibility_ok,
        "visibilityMessage": visibility_msg,
    }


@router.post("/upload-and-analyze")
async def upload_and_analyze(
    file: UploadFile = File(...),
    user_id: str = Depends(get_user_id),
):
    """
    Used for mix-and-match / recommendation flows:
      1. Check image quality
      2. Remove background (rembg — local ONNX)
      3. Check garment visibility
      4. Full clothing analysis on bg-removed image

    Returns:
      - processedImageBase64: transparent PNG of garment
      - visibilityOk / visibilityMessage: whether to prompt reupload
      - item: full detected clothing attributes
    """
    image_bytes = await file.read()

    quality = _check_image_quality(image_bytes)

    if not quality["ok"] and quality["score"] < 15:
        return {
            "success": False,
            "quality": quality,
            "processedImageBase64": None,
            "mimeType": "image/png",
            "item": {},
            "visibilityOk": False,
            "visibilityMessage": quality["issues"][0] if quality["issues"] else "Image quality too low.",
        }

    try:
        processed_bytes = _remove_background(image_bytes)
    except Exception as exc:
        import traceback
        traceback.print_exc()
        processed_bytes = image_bytes

    visibility_ok, visibility_msg = _check_garment_visibility(processed_bytes)
    processed_b64 = base64.b64encode(processed_bytes).decode()
    item = _analyze_clothing(processed_bytes)

    return {
        "success": True,
        "quality": quality,
        "processedImageBase64": processed_b64,
        "mimeType": "image/png",
        "item": item,
        "visibilityOk": visibility_ok,
        "visibilityMessage": visibility_msg,
    }


@router.post("/remove-bg-from-url")
async def remove_bg_from_url(
    req: AnalyzeRequest,
    user_id: str = Depends(get_user_id),
):
    """
    Fetch a remote image by URL and return it with background removed.
    Used by the Mix & Match canvas to show garments as floating cut-outs.
    Returns base64-encoded transparent PNG.
    """
    if not req.imageUrl:
        raise HTTPException(status_code=400, detail="imageUrl is required")

    import httpx
    try:
        resp = httpx.get(req.imageUrl, timeout=15, follow_redirects=True)
        resp.raise_for_status()
        image_bytes = resp.content
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Could not fetch image: {exc}")

    try:
        processed = _remove_background(image_bytes)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Background removal failed: {exc}")

    result_b64 = base64.b64encode(processed).decode()
    return {"success": True, "imageBase64": result_b64, "mimeType": "image/png"}


@router.post("/add-and-analyze")
async def add_and_analyze(
    file: UploadFile = File(...),
    user_id: str = Depends(get_user_id),
):
    """
    Endpoint for the Add Clothes flow.
    Checks for: person in photo, multiple items, item cropping, image quality.
    Returns visibilityOk/visibilityMessage for any blocking issue.
    """
    image_bytes = await file.read()

    quality = _check_image_quality(image_bytes)

    if not quality["ok"] and quality["score"] < 15:
        return {
            "success": False,
            "quality": quality,
            "item": {},
            "visibilityOk": False,
            "visibilityMessage": quality["issues"][0] if quality["issues"] else "Image quality too low.",
        }

    # 1. Check for person in the original (pre-bg-removal) image
    person_detected, person_msg = _check_for_person(image_bytes)
    if person_detected:
        return {
            "success": True,
            "quality": quality,
            "item": {},
            "visibilityOk": False,
            "visibilityMessage": person_msg,
        }

    # Run bg removal for shape-based checks and classification
    try:
        processed_bytes = _remove_background(image_bytes)
    except Exception:
        processed_bytes = image_bytes

    # 2. Check for multiple items in the bg-removed image
    multi_detected, multi_msg = _check_for_multiple_items(processed_bytes)
    if multi_detected:
        return {
            "success": True,
            "quality": quality,
            "item": {},
            "visibilityOk": False,
            "visibilityMessage": multi_msg,
        }

    # 3. Check garment visibility / cropping
    visibility_ok, visibility_msg = _check_garment_visibility(processed_bytes)

    colors = _extract_colors(processed_bytes, n=3)
    category, sub_category = _classify_category(processed_bytes)
    primary_color = colors[0] if colors else "Unknown"

    item = {
        "name": f"{primary_color} {sub_category}",
        "category": category,
        "subCategory": sub_category,
        "colors": colors,
    }

    return {
        "success": True,
        "quality": quality,
        "item": item,
        "visibilityOk": visibility_ok,
        "visibilityMessage": visibility_msg,
    }
