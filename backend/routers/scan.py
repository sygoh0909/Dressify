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
# CLIP model loading (shared by person detection + classification)
# ─────────────────────────────────────────────────────────────────────────────

_clip_model = None
_clip_processor = None

def _get_clip():
    global _clip_model, _clip_processor
    if _clip_model is None:
        import os
        os.environ["HF_HUB_DISABLE_PROGRESS_BARS"] = "1"
        os.environ["HF_HUB_DISABLE_SYMLINKS_WARNING"] = "1"
        os.environ["TRANSFORMERS_NO_ADVISORY_WARNINGS"] = "1"
        from transformers import CLIPModel, CLIPProcessor
        import logging
        logging.getLogger("huggingface_hub").setLevel(logging.ERROR)
        model_name = "openai/clip-vit-base-patch32"
        _clip_processor = CLIPProcessor.from_pretrained(model_name)
        _clip_model = CLIPModel.from_pretrained(model_name)
    return _clip_model, _clip_processor


# ─────────────────────────────────────────────────────────────────────────────
# Image content check — person / non-clothing / clothing detection via CLIP
# Returns (content_type: str, message: str)
# ─────────────────────────────────────────────────────────────────────────────

def _check_image_content(image_bytes: bytes) -> tuple[str, str]:
    """
    Classify image content into: 'clothing', 'person', or 'non_clothing'.
    Returns (result_type, error_message). If result_type == 'clothing', message is empty.
    """
    from PIL import Image
    import numpy as np

    try:
        img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    except Exception:
        return "clothing", ""

    try:
        model, processor = _get_clip()
    except Exception:
        return "clothing", ""

    prompts = [
        # Person prompts (indices 0-4)
        "a person wearing clothes",
        "a person modeling an outfit",
        "a mirror selfie showing someone's body",
        "a person's body without showing their face",
        "someone taking a photo of themselves wearing clothing",
        # Clothing-only prompts (indices 5-8)
        "clothing laid flat on a surface",
        "a piece of clothing on a hanger",
        "a garment photographed alone without any person",
        "a folded piece of clothing",
        # Non-clothing prompts (indices 9-13)
        "food or a meal on a plate",
        "electronics or gadgets",
        "furniture or home decor",
        "an animal or pet",
        "a random object that is not clothing",
    ]

    inputs = processor(text=prompts, images=img, return_tensors="pt", padding=True)

    import torch
    with torch.no_grad():
        outputs = model(**inputs)
        logits = outputs.logits_per_image[0]
        probs = logits.softmax(dim=0).numpy()

    person_score = float(probs[0:5].sum())
    clothing_score = float(probs[5:9].sum())
    non_clothing_score = float(probs[9:14].sum())

    if person_score > clothing_score and person_score > non_clothing_score:
        return "person", (
            "This photo appears to contain a person wearing the clothing. "
            "Please upload a photo of the item on its own (e.g. laid flat or on a hanger)."
        )

    if non_clothing_score > clothing_score:
        return "non_clothing", (
            "This doesn't appear to be a clothing item. "
            "Please upload a photo of a garment (e.g. shirt, pants, dress, jacket)."
        )

    return "clothing", ""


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

_rembg_session = None

def _remove_background(image_bytes: bytes) -> bytes:
    global _rembg_session
    from rembg import remove, new_session
    from PIL import Image

    if _rembg_session is None:
        _rembg_session = new_session("isnet-general-use")

    result = remove(
        image_bytes,
        session=_rembg_session,
        alpha_matting=True,
        alpha_matting_foreground_threshold=270,
        alpha_matting_background_threshold=20,
        alpha_matting_erode_size=10,
    )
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

# Pre-compute numpy array of named colors for vectorized distance
import numpy as _np_init
_NAMED_COLORS_ARR = _np_init.array([c[1] for c in _NAMED_COLORS], dtype=_np_init.float32)

def _nearest_color_name(r: int, g: int, b: int) -> str:
    import numpy as np
    pixel = np.array([r, g, b], dtype=np.float32)
    dists = np.linalg.norm(_NAMED_COLORS_ARR - pixel, axis=1)
    return _NAMED_COLORS[int(np.argmin(dists))][0]


def _extract_colors(image_bytes: bytes, n: int = 3) -> list[str]:
    from PIL import Image
    import numpy as np

    img_rgba = Image.open(io.BytesIO(image_bytes)).convert("RGBA")
    # Downsample for speed — colour detection doesn't need high res
    img_rgba = img_rgba.resize((150, 150), Image.LANCZOS)
    arr_rgba = np.array(img_rgba)
    alpha = arr_rgba[:, :, 3]
    arr_rgb = arr_rgba[:, :, :3]

    mask = alpha > 128
    pixels = arr_rgb[mask].reshape(-1, 3).astype(np.float32)

    if len(pixels) < 10:
        img = Image.open(io.BytesIO(image_bytes)).convert("RGB").resize((150, 150), Image.LANCZOS)
        arr = np.array(img).reshape(-1, 3).astype(np.float32)
        pixels = arr

    # Filter out near-white/near-black background remnants
    not_bg = ~(
        ((pixels > 230).all(axis=1)) |
        ((pixels < 25).all(axis=1))
    )
    fg_pixels = pixels[not_bg]
    if len(fg_pixels) > 50:
        pixels = fg_pixels

    # K-means with more clusters for better colour separation
    k = min(5, len(pixels))
    rng = np.random.default_rng(42)
    centres = pixels[rng.choice(len(pixels), k, replace=False)]

    for _ in range(25):
        dists = np.linalg.norm(pixels[:, None, :] - centres[None, :, :], axis=2)
        labels = np.argmin(dists, axis=1)
        new_centres = np.array([
            pixels[labels == j].mean(axis=0) if (labels == j).any() else centres[j]
            for j in range(k)
        ])
        if np.allclose(centres, new_centres, atol=0.5):
            break
        centres = new_centres

    counts = np.array([(labels == j).sum() for j in range(k)])
    order = np.argsort(-counts)

    # Map each cluster to a named color, keep top N distinct
    seen: set[str] = set()
    names: list[str] = []
    for j in order:
        # Skip tiny clusters (< 5% of pixels)
        if counts[j] < len(pixels) * 0.05:
            continue
        r, g, b = centres[j].astype(int)
        name = _nearest_color_name(int(r), int(g), int(b))
        if name not in seen:
            seen.add(name)
            names.append(name)
        if len(names) >= n:
            break

    return names or ["Unknown"]


# ─────────────────────────────────────────────────────────────────────────────
# CLIP-based category classification (local model, zero-shot)
# ─────────────────────────────────────────────────────────────────────────────

_CLIP_LABELS = [
    # (text prompt, category, subcategory)
    ("a t-shirt", "Tops", "T-Shirt"),
    ("a blouse or button-up shirt", "Tops", "Blouse"),
    ("a sweater or knit pullover", "Tops", "Sweater"),
    ("a tank top or sleeveless top", "Tops", "Tank Top"),
    ("a hoodie or sweatshirt", "Tops", "Hoodie"),
    ("jeans or denim pants", "Bottoms", "Jeans"),
    ("trousers or dress pants", "Bottoms", "Trousers"),
    ("a skirt", "Bottoms", "Skirt"),
    ("shorts", "Bottoms", "Shorts"),
    ("leggings or yoga pants", "Bottoms", "Leggings"),
    ("a long dress or maxi dress", "Dresses", "Maxi"),
    ("a short dress or mini dress", "Dresses", "Mini"),
    ("a midi dress or knee-length dress", "Dresses", "Midi"),
    ("a jacket or bomber jacket", "Outerwear", "Jacket"),
    ("a coat or long overcoat", "Outerwear", "Coat"),
    ("a blazer or suit jacket", "Outerwear", "Blazer"),
]


def _classify_category(image_bytes: bytes) -> tuple[str, str]:
    """
    Classify clothing using CLIP zero-shot classification.
    Returns (category, subcategory) or ("", "") if confidence is too low.
    """
    from PIL import Image
    import numpy as np

    img = Image.open(io.BytesIO(image_bytes)).convert("RGBA")
    # Composite onto white background for CLIP (it expects RGB)
    background = Image.new("RGB", img.size, (255, 255, 255))
    background.paste(img, mask=img.split()[3])
    img_rgb = background

    try:
        model, processor = _get_clip()
    except Exception:
        return ("", "")

    text_prompts = [label[0] for label in _CLIP_LABELS]

    inputs = processor(
        text=text_prompts,
        images=img_rgb,
        return_tensors="pt",
        padding=True,
    )

    import torch
    with torch.no_grad():
        outputs = model(**inputs)
        logits = outputs.logits_per_image[0]
        probs = logits.softmax(dim=0).numpy()

    best_idx = int(np.argmax(probs))
    confidence = float(probs[best_idx])

    if confidence < 0.15:
        return ("", "")

    _, category, sub_category = _CLIP_LABELS[best_idx]
    return (category, sub_category)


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
# Occasion detection via CLIP
# ─────────────────────────────────────────────────────────────────────────────

_OCCASION_PROMPTS = [
    ("clothing for casual everyday wear, relaxed and comfortable", "Casual"),
    ("clothing for the office or professional work setting", "Work"),
    ("clothing for a formal event, wedding, or gala", "Formal"),
    ("clothing for a party, night out, or club", "Party"),
    ("athletic sportswear or workout clothing", "Sports"),
    ("clothing for travel, comfortable and practical for trips", "Travel"),
    ("clothing for a festive celebration or holiday event", "Festive"),
]

# Rule-based occasion boost from subcategory
_SUBTYPE_OCCASIONS: dict[str, list[str]] = {
    "T-Shirt": ["Casual", "Travel", "Sports"],
    "Tank Top": ["Casual", "Sports"],
    "Hoodie": ["Casual", "Sports", "Travel"],
    "Sweater": ["Casual", "Work", "Travel"],
    "Cardigan": ["Casual", "Work"],
    "Shirt": ["Work", "Formal", "Casual"],
    "Blouse": ["Work", "Formal", "Party"],
    "Jeans": ["Casual", "Travel"],
    "Joggers": ["Casual", "Sports"],
    "Leggings": ["Sports", "Casual"],
    "Shorts": ["Casual", "Sports", "Travel"],
    "Trousers": ["Work", "Formal"],
    "Skirt": ["Work", "Casual", "Party"],
    "Maxi": ["Travel", "Casual", "Festive"],
    "Mini": ["Party", "Casual"],
    "Midi": ["Work", "Formal", "Festive"],
    "Cocktail": ["Party", "Formal", "Festive"],
    "Evening": ["Formal", "Festive", "Party"],
    "Jacket": ["Casual", "Work", "Travel"],
    "Blazer": ["Work", "Formal"],
    "Coat": ["Work", "Formal", "Travel"],
    "Vest": ["Casual", "Work"],
    "Parka": ["Casual", "Travel", "Sports"],
    "Trench": ["Work", "Formal"],
}

def _infer_occasions(image_bytes: bytes, sub_category: str = "") -> list[str]:
    """Use CLIP + subcategory rules to detect occasions. Returns multiple."""
    from PIL import Image
    import numpy as np

    try:
        img = Image.open(io.BytesIO(image_bytes)).convert("RGBA")
        background = Image.new("RGB", img.size, (255, 255, 255))
        background.paste(img, mask=img.split()[3])
        img_rgb = background.resize((224, 224), Image.LANCZOS)
    except Exception:
        return _SUBTYPE_OCCASIONS.get(sub_category, ["Casual"])

    try:
        model, processor = _get_clip()
    except Exception:
        return _SUBTYPE_OCCASIONS.get(sub_category, ["Casual"])

    prompts = [p[0] for p in _OCCASION_PROMPTS]
    inputs = processor(text=prompts, images=img_rgb, return_tensors="pt", padding=True)

    import torch
    with torch.no_grad():
        outputs = model(**inputs)
        logits = outputs.logits_per_image[0]
        probs = logits.softmax(dim=0).numpy()

    # Start with CLIP scores
    scores: dict[str, float] = {}
    for i, prob in enumerate(probs):
        scores[_OCCASION_PROMPTS[i][1]] = float(prob)

    # Boost with subcategory rules
    if sub_category and sub_category in _SUBTYPE_OCCASIONS:
        for occ in _SUBTYPE_OCCASIONS[sub_category]:
            scores[occ] = scores.get(occ, 0) + 0.1

    # Pick occasions above threshold
    occasions = [occ for occ, score in scores.items() if score > 0.15]

    return occasions if occasions else _SUBTYPE_OCCASIONS.get(sub_category, ["Casual"])


# ─────────────────────────────────────────────────────────────────────────────
# Style inference — rule-based mapping from subcategory + colors
# ─────────────────────────────────────────────────────────────────────────────

_SUBTYPE_STYLES: dict[str, list[str]] = {
    # Main style preferences
    "T-Shirt":   ["casual", "streetwear", "sporty"],
    "Tank Top":  ["casual", "sporty"],
    "Hoodie":    ["casual", "streetwear", "sporty", "cozy"],
    "Sweater":   ["casual", "minimalist", "cozy"],
    "Cardigan":  ["casual", "romantic", "bohemian", "cozy", "layered"],
    "Shirt":     ["formal", "minimalist", "preppy"],
    "Blouse":    ["formal", "romantic", "elegant"],
    "Jeans":     ["casual", "streetwear", "edgy"],
    "Joggers":   ["casual", "sporty", "streetwear", "cozy"],
    "Leggings":  ["sporty", "casual", "cozy"],
    "Shorts":    ["casual", "sporty", "streetwear"],
    "Trousers":  ["formal", "minimalist", "preppy", "elegant"],
    "Skirt":     ["romantic", "preppy", "elegant"],
    "Maxi":      ["romantic", "bohemian", "elegant"],
    "Mini":      ["casual", "romantic", "edgy"],
    "Midi":      ["elegant", "romantic", "minimalist"],
    "Cocktail":  ["formal", "elegant"],
    "Evening":   ["formal", "elegant"],
    "Casual":    ["casual"],
    "Sneakers":  ["casual", "streetwear", "sporty"],
    "Flats":     ["minimalist", "casual"],
    "Loafers":   ["formal", "preppy", "minimalist"],
    "Heels":     ["formal", "elegant", "romantic"],
    "Boots":     ["casual", "streetwear", "edgy", "layered"],
    "Sandals":   ["casual", "bohemian"],
    "Jacket":    ["casual", "streetwear", "edgy", "layered"],
    "Blazer":    ["formal", "preppy", "minimalist", "layered"],
    "Coat":      ["formal", "minimalist", "elegant", "layered"],
    "Vest":      ["casual", "preppy", "layered"],
    "Parka":     ["casual", "sporty", "cozy"],
    "Trench":    ["formal", "elegant", "minimalist", "layered"],
    "Backpack":  ["casual", "streetwear", "sporty"],
    "Tote":      ["minimalist", "casual"],
    "Handbag":   ["formal", "elegant"],
    "Clutch":    ["formal", "elegant"],
    "Crossbody": ["casual", "bohemian"],
    "Shoulder Bag": ["casual", "elegant"],
}

def _infer_styles(sub_category: str, colors: list[str]) -> list[str]:
    """Infer style tags from subcategory and color palette.
    Returns both main styles (casual, formal, minimalist, streetwear, romantic, sporty)
    and other preference styles (cozy, elegant, edgy, bohemian, preppy, layered).
    """
    styles: set[str] = set()
    if sub_category and sub_category in _SUBTYPE_STYLES:
        styles.update(_SUBTYPE_STYLES[sub_category])

    dark_colors = {"Black", "Navy", "Gray"}
    light_colors = {"White", "Beige", "Lavender", "Pink"}
    bold_colors = {"Red", "Orange", "Yellow", "Purple", "Green", "Blue"}
    warm_colors = {"Brown", "Beige", "Orange", "Red"}

    if colors:
        if all(c in dark_colors for c in colors):
            styles.discard("bohemian")
            styles.add("minimalist")
            styles.add("edgy")
        if any(c in bold_colors for c in colors):
            styles.add("streetwear")
        if all(c in light_colors for c in colors):
            styles.add("romantic")
            styles.add("elegant")
        if all(c in warm_colors | {"Beige", "Green"} for c in colors):
            styles.add("bohemian")

    return sorted(styles) if styles else ["casual"]


# ─────────────────────────────────────────────────────────────────────────────
# Full clothing analysis — operates on bg-removed PNG bytes
# ─────────────────────────────────────────────────────────────────────────────

def _classify_and_occasions(image_bytes: bytes) -> tuple[str, str, list[str]]:
    """Combined CLIP call for category + occasion detection (one forward pass)."""
    from PIL import Image
    import numpy as np

    try:
        img = Image.open(io.BytesIO(image_bytes)).convert("RGBA")
        background = Image.new("RGB", img.size, (255, 255, 255))
        background.paste(img, mask=img.split()[3])
        img_rgb = background.resize((224, 224), Image.LANCZOS)
    except Exception:
        return ("", "", ["Casual"])

    try:
        model, processor = _get_clip()
    except Exception:
        return ("", "", ["Casual"])

    # Combine all prompts into one batch
    cat_prompts = [label[0] for label in _CLIP_LABELS]
    occ_prompts = [p[0] for p in _OCCASION_PROMPTS]
    all_prompts = cat_prompts + occ_prompts
    cat_count = len(cat_prompts)

    inputs = processor(text=all_prompts, images=img_rgb, return_tensors="pt", padding=True)

    import torch
    with torch.no_grad():
        outputs = model(**inputs)
        logits = outputs.logits_per_image[0]
        all_probs = logits.numpy()

    # Category: softmax over category prompts only
    cat_logits = all_probs[:cat_count]
    cat_exp = np.exp(cat_logits - cat_logits.max())
    cat_probs = cat_exp / cat_exp.sum()
    best_idx = int(np.argmax(cat_probs))
    confidence = float(cat_probs[best_idx])

    if confidence < 0.15:
        category, sub_category = "", ""
    else:
        _, category, sub_category = _CLIP_LABELS[best_idx]

    # Occasion: softmax over occasion prompts only
    occ_logits = all_probs[cat_count:]
    occ_exp = np.exp(occ_logits - occ_logits.max())
    occ_probs = occ_exp / occ_exp.sum()

    scores: dict[str, float] = {}
    for i, prob in enumerate(occ_probs):
        scores[_OCCASION_PROMPTS[i][1]] = float(prob)

    # Boost with subcategory rules
    if sub_category and sub_category in _SUBTYPE_OCCASIONS:
        for occ in _SUBTYPE_OCCASIONS[sub_category]:
            scores[occ] = scores.get(occ, 0) + 0.1

    occasions = [occ for occ, score in scores.items() if score > 0.15]
    if not occasions:
        occasions = _SUBTYPE_OCCASIONS.get(sub_category, ["Casual"])

    return (category, sub_category, occasions)


def _analyze_clothing(image_bytes: bytes) -> dict:
    colors   = _extract_colors(image_bytes, n=3)
    category, sub_category, occasions = _classify_and_occasions(image_bytes)
    pattern  = _detect_pattern(image_bytes)
    styles   = _infer_styles(sub_category, colors)

    primary_color = colors[0] if colors else "Unknown"
    name = f"{primary_color} {sub_category}".strip() if sub_category else ""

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

    if sub_category and occasions:
        notes = (
            f"{pattern} {sub_category.lower()} in {', '.join(colors[:2]).lower()}. "
            f"Great for {occasions[0].lower()} wear."
        )
    else:
        notes = ""

    return {
        "name": name,
        "category": category,
        "subCategory": sub_category,
        "colors": colors,
        "pattern": pattern,
        "material": "",
        "occasions": occasions,
        "styles": styles,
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

    # 1. Check image content: person, non-clothing, or clothing
    content_type, content_msg = _check_image_content(image_bytes)
    if content_type != "clothing":
        return {
            "success": True,
            "quality": quality,
            "item": {},
            "visibilityOk": False,
            "visibilityMessage": content_msg,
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
    category, sub_category, occasions = _classify_and_occasions(processed_bytes)
    styles = _infer_styles(sub_category, colors)
    primary_color = colors[0] if colors else "Unknown"

    item = {
        "name": f"{primary_color} {sub_category}".strip() if sub_category else "",
        "category": category,
        "subCategory": sub_category,
        "colors": colors,
        "occasions": occasions,
        "styles": styles,
    }

    return {
        "success": True,
        "quality": quality,
        "item": item,
        "visibilityOk": visibility_ok,
        "visibilityMessage": visibility_msg,
    }
