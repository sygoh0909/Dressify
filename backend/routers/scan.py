from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from pydantic import BaseModel
from typing import Optional
import io
import base64
import math
import asyncio
import threading

from auth import get_user_id

try:
    import pillow_heif
    pillow_heif.register_heif_opener()
except ImportError:
    pass

router = APIRouter()

# Serialize heavy ML operations to prevent OOM under concurrent batch requests
_inference_lock = threading.Lock()


# ─────────────────────────────────────────────────────────────────────────────
# Image quality check  (Pillow + numpy — no API)
# ─────────────────────────────────────────────────────────────────────────────

def _check_image_quality(image_bytes: bytes) -> dict:
    from PIL import Image, UnidentifiedImageError
    import numpy as np

    try:
        img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    except (UnidentifiedImageError, Exception):
        return {"ok": False, "score": 0, "issues": ["Unsupported image format. Please upload a JPEG or PNG photo."]}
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

_CONTENT_PROMPTS = [
    # Person prompts (indices 0-3)
    "a person wearing clothes",
    "a person modeling an outfit",
    "a mirror selfie showing someone's body",
    "someone taking a photo of themselves wearing clothing",
    # Clothing-only prompts (indices 4-6)
    "clothing laid flat on a surface",
    "a piece of clothing on a hanger",
    "a garment photographed alone without any person",
    # Non-clothing prompts (indices 7-9)
    "food or a meal on a plate",
    "electronics or gadgets",
    "furniture or home decor",
]


def _check_image_content(image_bytes: bytes) -> tuple[str, str]:
    """
    Classify image content into: 'clothing', 'person', or 'non_clothing'.
    Returns (result_type, error_message). If result_type == 'clothing', message is empty.
    """
    from PIL import Image
    import numpy as np

    try:
        img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
        img = img.resize((224, 224), Image.LANCZOS)
    except Exception:
        return "clothing", ""

    try:
        model, processor = _get_clip()
    except Exception:
        return "clothing", ""

    inputs = processor(text=_CONTENT_PROMPTS, images=img, return_tensors="pt", padding=True)

    import torch
    with torch.no_grad():
        outputs = model(**inputs)
        logits = outputs.logits_per_image[0]
        probs = logits.softmax(dim=0).numpy()

    person_score = float(probs[0:4].sum())
    clothing_score = float(probs[4:7].sum())
    non_clothing_score = float(probs[7:10].sum())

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
    disconnected clothing item.

    Uses two strategies:
    1. Horizontal gap detection — finds bands of transparent rows splitting
       garments vertically (top + bottom stacked).
    2. Connected component analysis — finds physically separate blobs even
       when items are side-by-side or have only a small gap.
    """
    from PIL import Image
    import numpy as np

    _bilinear = getattr(getattr(Image, "Resampling", None), "BILINEAR", None) or Image.BILINEAR
    try:
        img = Image.open(io.BytesIO(processed_bytes)).convert("RGBA")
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

    _MULTI_MSG = (
        "This photo appears to contain more than one clothing item. "
        "Please upload one item per photo (e.g. tops and bottoms separately)."
    )

    # --- Strategy 1: horizontal gap detection (row density) ---
    row_density = opaque.sum(axis=1) / w

    # A gap row has < 3% opaque pixels (lowered from 5% for better sensitivity)
    gap_rows = row_density < 0.03

    in_blob = False
    blobs: list[int] = []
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

    # Each significant blob must be at least 10% of image height
    significant = [b for b in blobs if b >= h * 0.10]

    if len(significant) >= 2:
        return True, _MULTI_MSG

    # --- Strategy 2: connected component analysis ---
    try:
        from scipy import ndimage
    except ImportError:
        return False, ""

    # Dilate slightly to merge pixels within a single garment (closes small
    # holes like button gaps) but not enough to bridge two separate items.
    struct = ndimage.generate_binary_structure(2, 2)
    dilated = ndimage.binary_dilation(opaque, structure=struct, iterations=3)

    labeled, num_features = ndimage.label(dilated)
    if num_features < 2:
        return False, ""

    # Count components that are each at least 8% of total opaque area
    opaque_total = opaque.sum()
    min_component_pixels = opaque_total * 0.08
    significant_components = 0
    for comp_id in range(1, num_features + 1):
        comp_size = (labeled == comp_id).sum()
        if comp_size >= min_component_pixels:
            significant_components += 1

    if significant_components >= 2:
        return True, _MULTI_MSG

    # --- Strategy 3: width constriction (waist pinch) detection ---
    # When a top and bottom are stacked and touching, the row width profile
    # shows a sharp pinch where they meet. A single garment (including a real
    # jumpsuit) has a much smoother width profile.
    row_widths = np.zeros(h, dtype=np.int32)
    for y in range(h):
        cols = np.where(opaque[y])[0]
        if len(cols) > 0:
            row_widths[y] = cols[-1] - cols[0] + 1

    # Only analyze rows that have content
    content_rows = np.where(row_widths > 0)[0]
    if len(content_rows) < 10:
        return False, ""

    # Look at the middle 60% of the garment vertically (skip top/bottom edges)
    start_idx = int(len(content_rows) * 0.20)
    end_idx = int(len(content_rows) * 0.80)
    middle_rows = content_rows[start_idx:end_idx]

    if len(middle_rows) < 5:
        return False, ""

    middle_widths = row_widths[middle_rows]
    max_width = middle_widths.max()

    if max_width == 0:
        return False, ""

    # Find the minimum width in the middle zone relative to max
    min_width = middle_widths.min()
    constriction_ratio = min_width / max_width

    # A severe constriction (width drops below 30% of max) in the middle
    # strongly suggests two separate items touching at a narrow point.
    # Real jumpsuits maintain at least 40-50% width at the waist.
    if constriction_ratio < 0.30:
        # Verify: the regions above and below the pinch are both substantial
        min_row_idx = middle_rows[np.argmin(middle_widths)]
        above = row_widths[:min_row_idx]
        below = row_widths[min_row_idx + 1:]
        above_substantial = np.sum(above > max_width * 0.4) >= h * 0.10
        below_substantial = np.sum(below > max_width * 0.4) >= h * 0.10
        if above_substantial and below_substantial:
            return True, _MULTI_MSG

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

    if top_coverage > 0.70:
        return False, (
            "The top of the garment appears to be cut off. "
            "Please step back and make sure the full item is visible in the frame."
        )

    if bottom_coverage > 0.70:
        # Short/wide garments (vests, crop tops) naturally fill more vertical
        # space after bg removal. Check aspect ratio: if garment is short
        # (wider than tall), allow higher bottom coverage before flagging.
        rows_any = np.any(opaque, axis=1)
        cols_any = np.any(opaque, axis=0)
        crop_threshold = 0.85
        if rows_any.any() and cols_any.any():
            r_min = int(np.argmax(rows_any))
            r_max = int(h - 1 - np.argmax(rows_any[::-1]))
            c_min = int(np.argmax(cols_any))
            c_max = int(w - 1 - np.argmax(cols_any[::-1]))
            g_h = r_max - r_min
            g_w = c_max - c_min
            aspect = g_h / max(g_w, 1)
            if aspect < 1.2:
                crop_threshold = 0.95
        if bottom_coverage > crop_threshold:
            return False, (
                "The bottom of the garment appears to be cut off. "
                "Please step back and make sure the full item is visible in the frame."
            )

    if left_coverage > 0.70:
        return False, (
            "The left side of the garment appears to be cut off. "
            "Please step back and centre the item in the frame."
        )

    if right_coverage > 0.70:
        return False, (
            "The right side of the garment appears to be cut off. "
            "Please step back and centre the item in the frame."
        )

    # Check if garment is centred — bounding box should be reasonably centred
    rows_with_garment = np.any(opaque, axis=1)
    cols_with_garment = np.any(opaque, axis=0)
    if rows_with_garment.any() and cols_with_garment.any():
        first_row = np.argmax(rows_with_garment)
        last_row  = h - 1 - np.argmax(rows_with_garment[::-1])
        first_col = np.argmax(cols_with_garment)
        last_col  = w - 1 - np.argmax(cols_with_garment[::-1])
        garment_h = last_row - first_row
        garment_w = last_col - first_col
        garment_area_ratio = (garment_h * garment_w) / max(h * w, 1)
        if garment_area_ratio < 0.12 and garment_h < h * 0.25:
            return False, (
                "The garment looks too small or distant in the photo. "
                "Move closer so the clothing fills most of the frame."
            )

    return True, ""


# ─────────────────────────────────────────────────────────────────────────────
# Background removal  (rembg — local ONNX model, no API)
# ─────────────────────────────────────────────────────────────────────────────

_BG_REMOVAL_REJECT_MSG = (
    "The clothing item blends too much with the background and cannot be "
    "separated properly. Please retake the photo against a darker or more "
    "contrasting background (e.g. a dark surface for light-coloured items)."
)

_rembg_session = None
_rembg_session_isnet = None


def _looks_like_sleeves_removed(mask_arr, strict: bool = False) -> bool:
    """
    Detect if bg removal likely ate the sleeves off a long-sleeved garment.

    Two signals:
    1. High uncertainty ratio: large grey zones (30-200) relative to confident
       foreground (>200) — indicates the model is unsure about garment edges.
    2. The confident core (>200) is significantly narrower than the uncertain
       zone (>30) — the grey areas are likely sleeves fading out.

    strict=True uses tighter thresholds (used after isnet retry — if still bad, reject).
    """
    import numpy as np

    high_conf = mask_arr > 200
    any_signal = mask_arr > 30

    high_count = float(high_conf.sum())
    uncertain_count = float(((mask_arr > 30) & (mask_arr <= 200)).sum())

    if high_count < 100:
        return False

    uncertainty_ratio = uncertain_count / high_count

    # Bbox of confident core vs bbox of full signal
    rows_hi = np.any(high_conf, axis=1)
    cols_hi = np.any(high_conf, axis=0)
    rows_any = np.any(any_signal, axis=1)
    cols_any = np.any(any_signal, axis=0)

    if not rows_hi.any() or not rows_any.any():
        return False

    c_min_hi = int(np.argmax(cols_hi))
    c_max_hi = int(len(cols_hi) - 1 - np.argmax(cols_hi[::-1]))
    w_hi = c_max_hi - c_min_hi + 1

    c_min_any = int(np.argmax(cols_any))
    c_max_any = int(len(cols_any) - 1 - np.argmax(cols_any[::-1]))
    w_any = c_max_any - c_min_any + 1

    width_expansion = w_any / max(w_hi, 1)

    r_min_hi = int(np.argmax(rows_hi))
    r_max_hi = int(len(rows_hi) - 1 - np.argmax(rows_hi[::-1]))
    h_hi = r_max_hi - r_min_hi + 1
    aspect_hi = h_hi / max(w_hi, 1)

    print(f"[DEBUG] Sleeve check{' (strict)' if strict else ''}: uncertainty_ratio={uncertainty_ratio:.2f}, "
          f"width_expansion={width_expansion:.2f}, aspect_core={aspect_hi:.2f}")

    if strict:
        # After isnet retry: even mild uncertainty with any expansion means
        # the garment still can't be properly segmented
        if uncertainty_ratio > 0.12 and width_expansion > 1.10:
            return True
        if aspect_hi > 1.10 and uncertainty_ratio > 0.06:
            return True
    else:
        # First pass (u2net): trigger isnet retry
        if uncertainty_ratio > 0.25 and width_expansion > 1.2:
            return True
        if aspect_hi > 1.15 and uncertainty_ratio > 0.08 and width_expansion > 1.2:
            return True

    return False


def _apply_mask_to_image(img_in, mask_arr, image_bytes, session, use_matting: bool):
    """Apply mask to image with optional alpha matting."""
    from rembg import remove
    from PIL import Image
    import numpy as np

    if use_matting:
        matted_result = remove(
            image_bytes,
            session=session,
            alpha_matting=True,
            alpha_matting_foreground_threshold=240,
            alpha_matting_background_threshold=10,
            alpha_matting_erode_size=5,
        )
        img = Image.open(io.BytesIO(matted_result)).convert("RGBA")
    else:
        from scipy.ndimage import binary_fill_holes, binary_dilation
        binary_mask = mask_arr > 50
        binary_mask = binary_fill_holes(binary_mask)
        binary_mask = binary_dilation(binary_mask, iterations=1)
        final_mask = np.where(binary_mask, 255, 0).astype(np.uint8)
        img_rgba = img_in.convert("RGBA")
        img_arr = np.array(img_rgba)
        img_arr[:, :, 3] = final_mask
        img = Image.fromarray(img_arr, "RGBA")

    return img


def _remove_background(image_bytes: bytes) -> bytes:
    global _rembg_session, _rembg_session_isnet
    from rembg import remove, new_session
    from PIL import Image
    import numpy as np

    if _rembg_session is None:
        _rembg_session = new_session("u2net")

    # Downscale large images before bg removal for speed (1024px max side)
    img_in = Image.open(io.BytesIO(image_bytes))
    max_side = max(img_in.width, img_in.height)
    if max_side > 1024:
        scale = 1024 / max_side
        new_w = int(img_in.width * scale)
        new_h = int(img_in.height * scale)
        img_in = img_in.resize((new_w, new_h), Image.LANCZOS)
        buf_in = io.BytesIO()
        img_in.save(buf_in, format="PNG")
        image_bytes = buf_in.getvalue()

    # Get mask only (no alpha matting) — rembg only_mask returns a grayscale mask
    mask_bytes = remove(
        image_bytes,
        session=_rembg_session,
        alpha_matting=False,
        only_mask=True,
    )
    mask_img = Image.open(io.BytesIO(mask_bytes)).convert("L")

    # Ensure mask matches input dimensions
    if mask_img.size != img_in.size:
        mask_img = mask_img.resize(img_in.size, Image.LANCZOS)

    mask_arr = np.array(mask_img)

    # Check if u2net likely removed sleeves — retry with isnet-general-use
    if _looks_like_sleeves_removed(mask_arr):
        print("[DEBUG] BG removal: u2net result looks like sleeves were removed, retrying with isnet-general-use")
        if _rembg_session_isnet is None:
            _rembg_session_isnet = new_session("isnet-general-use")

        mask_bytes_isnet = remove(
            image_bytes,
            session=_rembg_session_isnet,
            alpha_matting=False,
            only_mask=True,
        )
        mask_img_isnet = Image.open(io.BytesIO(mask_bytes_isnet)).convert("L")
        if mask_img_isnet.size != img_in.size:
            mask_img_isnet = mask_img_isnet.resize(img_in.size, Image.LANCZOS)
        mask_arr_isnet = np.array(mask_img_isnet)

        # Use isnet result if it captured more of the garment (wider mask)
        isnet_coverage = float((mask_arr_isnet > 128).sum())
        u2net_coverage = float((mask_arr > 128).sum())
        print(f"[DEBUG] Coverage comparison: u2net={u2net_coverage:.0f}px, isnet={isnet_coverage:.0f}px")

        if isnet_coverage > u2net_coverage * 1.15:
            mask_arr = mask_arr_isnet
            session_to_use = _rembg_session_isnet
            print("[DEBUG] Using isnet-general-use result (more coverage)")
        else:
            session_to_use = _rembg_session
            print("[DEBUG] Keeping u2net result (isnet not significantly better)")

        # After choosing the best mask, check if it STILL looks bad.
        # Use stricter thresholds for the second check — if we already know
        # u2net struggled, even mild uncertainty in isnet means the image
        # has too little contrast for reliable segmentation.
        if _looks_like_sleeves_removed(mask_arr, strict=True):
            print("[DEBUG] BG removal: isnet result still looks bad — rejecting image")
            return None
    else:
        session_to_use = _rembg_session

    # Check garment brightness to decide if alpha matting is safe
    foreground_mask = mask_arr > 128
    use_matting = True
    if np.any(foreground_mask):
        img_rgb = np.array(img_in.convert("RGB"))
        garment_brightness = float(np.mean(img_rgb[foreground_mask]))
        dark_ratio = float(np.mean(np.mean(img_rgb[foreground_mask], axis=1) < 50))
        print(f"[DEBUG] BG removal: garment_brightness={garment_brightness:.1f}, dark_ratio={dark_ratio:.2f}, use_matting={garment_brightness >= 110 and dark_ratio <= 0.35}")
        if garment_brightness < 110 or dark_ratio > 0.35:
            use_matting = False

    img = _apply_mask_to_image(img_in, mask_arr, image_bytes, session_to_use, use_matting)

    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def _tight_crop(image_bytes: bytes) -> bytes:
    """Always crop tight around the garment for CLIP classification accuracy."""
    from PIL import Image
    import numpy as np

    img = Image.open(io.BytesIO(image_bytes)).convert("RGBA")
    arr = np.array(img)
    alpha = arr[:, :, 3]
    h, w = alpha.shape

    opaque = alpha > 30
    rows = np.any(opaque, axis=1)
    cols = np.any(opaque, axis=0)

    if not rows.any() or not cols.any():
        return image_bytes

    r_min = int(np.argmax(rows))
    r_max = int(h - 1 - np.argmax(rows[::-1]))
    c_min = int(np.argmax(cols))
    c_max = int(w - 1 - np.argmax(cols[::-1]))

    garment_h = r_max - r_min
    garment_w = c_max - c_min

    pad_v = int(garment_h * 0.05)
    pad_h = int(garment_w * 0.05)

    crop_top = max(0, r_min - pad_v)
    crop_bottom = min(h, r_max + pad_v + 1)
    crop_left = max(0, c_min - pad_h)
    crop_right = min(w, c_max + pad_h + 1)

    cropped = img.crop((crop_left, crop_top, crop_right, crop_bottom))

    buf = io.BytesIO()
    cropped.save(buf, format="PNG")
    return buf.getvalue()


def _auto_crop(image_bytes: bytes) -> bytes:
    """
    Auto-crop the bg-removed image only when the garment is small/distant in the
    frame (occupies less than 60% of image area). When it already fills the frame
    well, skip cropping to avoid unnecessary enlargement or cut-off on display.
    Adds 10% padding on each side to ensure nothing is cut off.
    """
    from PIL import Image
    import numpy as np

    img = Image.open(io.BytesIO(image_bytes)).convert("RGBA")
    arr = np.array(img)
    alpha = arr[:, :, 3]
    h, w = alpha.shape

    opaque = alpha > 30
    rows = np.any(opaque, axis=1)
    cols = np.any(opaque, axis=0)

    if not rows.any() or not cols.any():
        return image_bytes

    r_min = int(np.argmax(rows))
    r_max = int(h - 1 - np.argmax(rows[::-1]))
    c_min = int(np.argmax(cols))
    c_max = int(w - 1 - np.argmax(cols[::-1]))

    garment_h = r_max - r_min
    garment_w = c_max - c_min

    garment_area_ratio = (garment_h * garment_w) / max(h * w, 1)
    if garment_area_ratio >= 0.60:
        return image_bytes

    pad_v = int(garment_h * 0.10)
    pad_h = int(garment_w * 0.10)

    crop_top = max(0, r_min - pad_v)
    crop_bottom = min(h, r_max + pad_v + 1)
    crop_left = max(0, c_min - pad_h)
    crop_right = min(w, c_max + pad_h + 1)

    cropped = img.crop((crop_left, crop_top, crop_right, crop_bottom))

    buf = io.BytesIO()
    cropped.save(buf, format="PNG")
    return buf.getvalue()


# ─────────────────────────────────────────────────────────────────────────────
# Colour extraction  (Pillow + numpy — no API)
# ─────────────────────────────────────────────────────────────────────────────

_NAMED_COLORS: list[tuple[str, tuple[int, int, int]]] = [
    ("Black",   (15,  15,  15)),
    ("White",   (250, 250, 250)),
    ("Gray",    (140, 140, 140)),
    ("Beige",   (212, 197, 185)),
    ("Brown",   (139, 90,  43)),
    ("Pink",    (248, 180, 200)),
    ("Red",     (200, 40,  40)),
    ("Orange",  (240, 120, 30)),
    ("Yellow",  (245, 200, 50)),
    ("Green",   (30,  160, 100)),
    ("Blue",    (60,  130, 220)),
    ("Navy",    (25,  45,  100)),
    ("Purple",  (140, 60,  200)),
    ("Lavender",(180, 165, 240)),
    ("Teal",    (30,  170, 160)),
    ("Cream",   (255, 250, 205)),
]

import numpy as _np_init
_NAMED_COLORS_ARR = _np_init.array([c[1] for c in _NAMED_COLORS], dtype=_np_init.float32)

# HSV references for hue-based chromatic matching
# Format: (name, hue_center_0_360, hue_range, min_sat, max_sat, min_val, max_val)
_HSV_COLOR_RULES: list[tuple[str, float, float, float, float, float, float]] = [
    # name,      hue_center, hue_range, min_s, max_s, min_v, max_v
    ("Red",      0,    25,   0.45, 1.0, 0.30, 1.0),
    ("Red",      355,  25,   0.45, 1.0, 0.30, 1.0),
    ("Pink",     340,  40,   0.07, 0.65, 0.35, 1.0),
    ("Orange",   25,   20,   0.50, 1.0, 0.55, 1.0),
    ("Brown",    25,   35,   0.15, 1.0, 0.10, 0.58),
    ("Yellow",   50,   20,   0.40, 1.0, 0.60, 1.0),
    ("Green",    130,  40,   0.25, 1.0, 0.20, 1.0),
    ("Teal",     175,  15,   0.30, 1.0, 0.30, 1.0),
    ("Blue",     215,  40,   0.15, 1.0, 0.30, 1.0),
    ("Blue",     200,  30,   0.10, 0.40, 0.35, 0.75),
    ("Navy",     225,  25,   0.50, 1.0, 0.10, 0.38),
    ("Purple",   280,  40,   0.25, 1.0, 0.25, 1.0),
    ("Lavender", 265,  35,   0.10, 0.45, 0.60, 1.0),
    ("Beige",    30,   30,   0.10, 0.35, 0.65, 0.90),
    ("Cream",    45,   30,   0.05, 0.25, 0.85, 1.0),
]


def _hue_dist(h1: float, h2: float) -> float:
    d = abs(h1 - h2)
    return min(d, 360 - d)


def _nearest_color_name(r: int, g: int, b: int) -> str:
    import colorsys

    h, s, v = colorsys.rgb_to_hsv(r / 255.0, g / 255.0, b / 255.0)
    h_deg = h * 360.0

    # 1) Achromatic: low saturation — widened from 0.10 to catch blue-cast greys
    # Exception: light pastels (pink, lavender) can have s < 0.22 but a clear hue.
    if s < 0.22:
        # Light pastel pink: pink/red hue, r dominates over both g and b.
        # Use r-g and r-b margins instead of saturation to catch heavily averaged pink.
        # Scale the minimum margin with brightness so dark greys don't false-positive.
        # At v=0.63 (actual pink cluster): min=8. At v=0.55 (dark grey): min=11.
        _pink_min = max(8, int((1.0 - v) * 25))
        if v > 0.40 and (h_deg >= 310 or h_deg <= 15) and (r - g) >= _pink_min and (r - b) >= _pink_min:
            return "Pink"
        # Light pastel lavender: blue-purple hue, some saturation, high brightness
        if s >= 0.07 and v > 0.65 and 230 <= h_deg <= 300 and b >= r:
            return "Lavender"
        if v < 0.20:
            return "Black"
        if v > 0.93:
            return "White"
        if v > 0.85:
            warmth = r - b
            if warmth > 10:
                return "Cream"
            return "White"
        if v > 0.70:
            warmth = r - b
            if warmth < -10 and s >= 0.08:
                return "Blue"
            if warmth > 15:
                return "Beige"
            return "White"
        if v > 0.60:
            warmth = r - b
            if warmth < -10 and s >= 0.08:
                return "Blue"
            if warmth > 15:
                return "Beige"
            # Only call White if there's actual warmth; otherwise it's a light grey
            if warmth >= 5:
                return "White"
        # Warm-toned dark pixels: detect brown (plaid/tweed fabrics)
        warmth = r - b
        if warmth > 6 and h_deg < 45 and s > 0.10:
            return "Brown"
        return "Gray"

    # Very dark with some saturation → still black
    if v < 0.15:
        return "Black"

    # 2) Chromatic: score against HSV rules
    best_name = "Gray"
    best_score = 999.0

    for name, hue_c, hue_r, min_s, max_s, min_v, max_v in _HSV_COLOR_RULES:
        hd = _hue_dist(h_deg, hue_c)
        if hd > hue_r:
            continue
        if s < min_s or s > max_s:
            continue
        if v < min_v or v > max_v:
            continue
        # Score: lower is better. Weight hue distance heavily.
        score = hd / hue_r
        if score < best_score:
            best_score = score
            best_name = name

    if best_score < 999.0:
        return best_name

    # 3) Fallback: Euclidean RGB but exclude colours from wrong hue family
    import numpy as np
    # Warm hues (0-80°) should never match cool colours and vice versa
    warm_hue = (h_deg <= 80) or (h_deg >= 320)
    cool_hue = 160 <= h_deg <= 300
    exclude = set()
    if warm_hue:
        exclude = {"Blue", "Navy", "Teal", "Purple", "Lavender"}
    elif cool_hue:
        exclude = {"Brown", "Orange", "Yellow", "Beige", "Cream"}

    chromatic_indices = [i for i, (name, _) in enumerate(_NAMED_COLORS)
                        if name not in ("Black", "White", "Gray") and name not in exclude]
    if not chromatic_indices:
        chromatic_indices = [i for i, (name, _) in enumerate(_NAMED_COLORS)
                            if name not in ("Black", "White", "Gray")]
    pixel = np.array([r, g, b], dtype=np.float32)
    chromatic_arr = _NAMED_COLORS_ARR[chromatic_indices]
    dists = np.linalg.norm(chromatic_arr - pixel, axis=1)
    best = chromatic_indices[int(np.argmin(dists))]
    return _NAMED_COLORS[best][0]


def _extract_colors(image_bytes: bytes, n: int = 3) -> list[str]:
    from PIL import Image
    import numpy as np

    img_rgba = Image.open(io.BytesIO(image_bytes)).convert("RGBA")
    img_rgba = img_rgba.resize((200, 200), Image.LANCZOS)
    arr_rgba = np.array(img_rgba)
    alpha = arr_rgba[:, :, 3]
    arr_rgb = arr_rgba[:, :, :3]

    mask = alpha > 128
    pixels = arr_rgb[mask].reshape(-1, 3).astype(np.float32)

    if len(pixels) < 10:
        img = Image.open(io.BytesIO(image_bytes)).convert("RGB").resize((200, 200), Image.LANCZOS)
        arr = np.array(img).reshape(-1, 3).astype(np.float32)
        pixels = arr

    # Filter background remnants — only remove pixels that are VERY close to
    # pure white/black (avoids removing actual dark/light garments)
    is_near_white = (pixels > 248).all(axis=1)
    is_near_black = (pixels < 15).all(axis=1)
    not_bg = ~(is_near_white | is_near_black)
    fg_pixels = pixels[not_bg]
    # Only filter if it doesn't remove most of the garment (white garments)
    if len(fg_pixels) > len(pixels) * 0.3:
        pixels = fg_pixels

    # K-means with 6 clusters for finer colour separation
    k = min(6, len(pixels))
    rng = np.random.default_rng(42)
    # Use k-means++ style initialization for better convergence
    indices = [rng.integers(len(pixels))]
    for _ in range(k - 1):
        dists_to_nearest = np.min(
            np.linalg.norm(pixels[:, None, :] - pixels[indices][None, :, :], axis=2), axis=1
        )
        probs = dists_to_nearest / (dists_to_nearest.sum() + 1e-8)
        indices.append(rng.choice(len(pixels), p=probs))
    centres = pixels[indices].copy()

    for _ in range(30):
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
    total_pixels = len(pixels)
    order = np.argsort(-counts)

    # Only report colors with significant coverage (>=35% of garment pixels).
    # The dominant color is always included; secondary colors need real presence.
    # Pre-compute signals for white/beige disambiguation.
    # White garments: high fraction of truly bright pixels AND low saturation variance.
    # Beige garments: few bright pixels AND higher saturation variance (uneven warm tone).
    import colorsys as _cs_global
    _sample = pixels[::max(1, len(pixels)//400)]
    _hsv_sample = np.array([_cs_global.rgb_to_hsv(p[0]/255, p[1]/255, p[2]/255) for p in _sample])
    _bright_frac = float(np.mean(_hsv_sample[:, 2] > 0.75))
    _sat_std     = float(np.std(_hsv_sample[:, 1]))

    seen: set[str] = set()
    names: list[str] = []
    for j in order:
        coverage = counts[j] / total_pixels
        # Always include the dominant cluster; others need >=35% coverage
        if len(names) > 0 and coverage < 0.35:
            continue
        r, g, b = centres[j].astype(int)
        name = _nearest_color_name(int(r), int(g), int(b))
        # Upgrade White -> Beige for warm-toned clusters where truly bright pixels
        # are rare across the whole garment (< 10% of pixels above v=0.75).
        if name == "White":
            _c_warmth = int(r) - int(b)
            _c_s = _cs_global.rgb_to_hsv(int(r)/255, int(g)/255, int(b)/255)[1]
            # Beige: warm, dim, AND high saturation variance (uniform beige fabric).
            # White: either bright enough (bright_frac >= 0.05) OR low sat variance (printed fabric).
            if _c_warmth >= 8 and _c_s >= 0.05 and _bright_frac < 0.05 and _sat_std >= 0.04:
                name = "Beige"
        import colorsys as _cs_dbg
        _h_dbg, _s_dbg, _v_dbg = _cs_dbg.rgb_to_hsv(r/255, g/255, b/255)
        print(f"[DEBUG] Color cluster: RGB=({r},{g},{b}), HSV=({_h_dbg*360:.0f},{_s_dbg:.2f},{_v_dbg:.2f}), name={name}, coverage={coverage:.2f}")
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
    # Tops — short garments covering ONLY the upper body, ending at waist/hip
    ("a plain cotton t-shirt with round neck and short sleeves, waist length", "Tops", "T-Shirt"),
    ("a feminine blouse with delicate fabric, ruffles or lace details", "Tops", "Blouse"),
    ("a thick knit sweater or wool pullover for cold weather", "Tops", "Sweater"),
    ("a sleeveless tank top or camisole, short torso-length garment with thin straps and no sleeves", "Tops", "Tank Top"),
    ("a hoodie sweatshirt with a drawstring hood, a casual cotton pullover with long sleeves and a hood", "Tops", "Hoodie"),
    ("a knit cardigan that buttons or opens at the front with long sleeves", "Tops", "Cardigan"),
    ("a collared button-up shirt or polo shirt with collar", "Tops", "Shirt"),
    # Bottoms — garments covering ONLY the lower body from waist down, no chest coverage
    ("blue denim jeans pants that cover legs from waist to ankles", "Bottoms", "Jeans"),
    ("formal trousers or dress pants covering legs", "Bottoms", "Trousers"),
    ("a skirt that hangs from the waist, a tube or flared fabric covering hips and thighs with no straps", "Bottoms", "Skirt"),
    ("shorts ending above the knee covering only the lower body", "Bottoms", "Shorts"),
    ("tight leggings or yoga pants", "Bottoms", "Leggings"),
    ("joggers or sweatpants", "Bottoms", "Joggers"),
    # Jumpsuits — one-piece with pants, full body coverage from shoulder to legs
    ("overalls or dungarees with a bib front panel, visible shoulder straps, metal buckles or snaps, and shorts or pants attached below the waist", "Jumpsuits", "Overalls"),
    ("a romper or playsuit one-piece with shorts", "Jumpsuits", "Romper"),
    ("a jumpsuit one-piece with long pants", "Jumpsuits", "Jumpsuit"),
    # Dresses — one-piece garments that extend below the waist with a skirt
    ("a full length maxi dress reaching the ankles or floor", "Dresses", "Maxi"),
    ("a short dress that ends above the knee, showing legs", "Dresses", "Mini"),
    ("a polo dress or collared dress with collar and buttons extending well past the hips to knee length or below, a single piece from collar to hem", "Dresses", "Midi"),
    ("a tight bodycon dress that hugs the body shape", "Dresses", "Bodycon"),
    ("a flared A-line dress that widens from the waist", "Dresses", "A-Line"),
    ("a wrap dress that ties or wraps around the waist", "Dresses", "Wrap"),
    # Outerwear — worn over other clothes
    ("a jacket or bomber jacket", "Outerwear", "Jacket"),
    ("a long coat or overcoat", "Outerwear", "Coat"),
    ("a blazer or suit jacket", "Outerwear", "Blazer"),
    ("a vest or gilet without sleeves, a sleeveless button-front waistcoat or V-neck pullover vest with buttons or a deep neckline", "Outerwear", "Vest"),
    ("a parka or puffer jacket", "Outerwear", "Parka"),
]


def _classify_category(image_bytes: bytes) -> tuple[str, str]:
    """
    Classify clothing using CLIP zero-shot classification.
    Returns (category, subcategory) or ("", "") if confidence is too low.
    """
    from PIL import Image
    import numpy as np

    img = Image.open(io.BytesIO(image_bytes)).convert("RGBA")
    background = Image.new("RGB", img.size, (255, 255, 255))
    background.paste(img, mask=img.split()[3])
    img_rgb = background.resize((224, 224), Image.LANCZOS)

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

    if confidence < 0.08:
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
    "Blouse": ["Work", "Formal", "Party"],
    "Shirt": ["Casual", "Work"],
    "Jeans": ["Casual", "Travel"],
    "Joggers": ["Casual", "Sports"],
    "Leggings": ["Sports", "Casual"],
    "Shorts": ["Casual", "Sports", "Travel"],
    "Trousers": ["Work", "Formal"],
    "Skirt": ["Work", "Casual", "Party"],
    "Overalls": ["Casual", "Travel"],
    "Romper": ["Casual", "Party", "Travel"],
    "Jumpsuit": ["Casual", "Party", "Work"],
    "Maxi": ["Travel", "Casual", "Festive"],
    "Mini": ["Party", "Casual"],
    "Midi": ["Work", "Formal", "Festive"],
    "Bodycon": ["Party", "Formal", "Festive"],
    "A-Line": ["Casual", "Work", "Festive"],
    "Wrap": ["Work", "Casual", "Party"],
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
    "Blouse":    ["formal", "romantic", "elegant"],
    "Shirt":     ["casual", "formal", "preppy"],
    "Jeans":     ["casual", "streetwear", "edgy"],
    "Joggers":   ["casual", "sporty", "streetwear", "cozy"],
    "Leggings":  ["sporty", "casual", "cozy"],
    "Shorts":    ["casual", "sporty", "streetwear"],
    "Trousers":  ["formal", "minimalist", "preppy", "elegant"],
    "Skirt":     ["romantic", "preppy", "elegant"],
    "Overalls":  ["casual", "streetwear", "sporty"],
    "Romper":    ["casual", "romantic", "sporty"],
    "Jumpsuit":  ["casual", "elegant", "minimalist"],
    "Maxi":      ["romantic", "bohemian", "elegant"],
    "Mini":      ["casual", "romantic", "edgy"],
    "Midi":      ["elegant", "romantic", "minimalist"],
    "Bodycon":   ["formal", "elegant", "edgy"],
    "A-Line":    ["casual", "romantic", "elegant"],
    "Wrap":      ["casual", "romantic", "elegant"],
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

def _has_leg_shape(image_bytes: bytes) -> bool:
    """
    Detect if the bottom portion of the garment splits into two legs or narrows
    into a pant-leg shape. Overalls/jumpsuits have this; tank tops don't.
    Checks: bottom 30% of garment has a gap (split) or narrows significantly
    compared to the middle torso area.
    """
    from PIL import Image
    import numpy as np

    try:
        img = Image.open(io.BytesIO(image_bytes)).convert("RGBA")
        arr = np.array(img)
        alpha = arr[:, :, 3]
        opaque = alpha > 30
        rows_any = np.any(opaque, axis=1)
        if not rows_any.any():
            return False
        r_min = int(np.argmax(rows_any))
        r_max = int(len(rows_any) - 1 - np.argmax(rows_any[::-1]))
        garment = opaque[r_min:r_max + 1, :]
        total_rows = garment.shape[0]
        if total_rows < 20:
            return False

        row_widths = garment.sum(axis=1).astype(np.float32)

        mid_start = total_rows // 3
        mid_end = 2 * total_rows // 3
        bot_start = int(total_rows * 0.7)

        mid_avg = float(row_widths[mid_start:mid_end].mean())
        bot_avg = float(row_widths[bot_start:].mean())

        # Legs narrow: bottom is significantly narrower than middle torso
        if mid_avg > 0 and bot_avg / mid_avg < 0.75:
            return True

        # Check for a split/gap in the bottom rows (two legs with space between)
        bot_rows = garment[bot_start:, :]
        gap_count = 0
        for row in bot_rows:
            if not row.any():
                continue
            cols_with_pixels = np.where(row)[0]
            if len(cols_with_pixels) < 2:
                continue
            left = cols_with_pixels[0]
            right = cols_with_pixels[-1]
            interior = row[left:right + 1]
            gap_pixels = np.sum(~interior)
            if gap_pixels > (right - left) * 0.15:
                gap_count += 1
        if gap_count > len(bot_rows) * 0.3:
            return True

        return False
    except Exception:
        return False


def _get_garment_shape(image_bytes: bytes) -> tuple[float, bool, bool]:
    """
    Analyse garment silhouette from bg-removed image.
    Returns (aspect_ratio, is_dress_shape, is_straight).

    is_dress_shape is True when the garment has dress-like characteristics:
    flaring out at the bottom, a waist pinch, or significant width variation.

    is_straight is True when the garment has a boxy/rectangular silhouette
    with consistent width throughout — typical of shirts, even long ones.
    """
    from PIL import Image
    import numpy as np

    try:
        img = Image.open(io.BytesIO(image_bytes)).convert("RGBA")
        arr = np.array(img)
        alpha = arr[:, :, 3]
        opaque = alpha > 30
        rows = np.any(opaque, axis=1)
        cols = np.any(opaque, axis=0)
        if not rows.any() or not cols.any():
            return 1.0, False, True
        r_min = int(np.argmax(rows))
        r_max = int(len(rows) - 1 - np.argmax(rows[::-1]))
        c_min = int(np.argmax(cols))
        c_max = int(len(cols) - 1 - np.argmax(cols[::-1]))
        h = r_max - r_min + 1
        w = c_max - c_min + 1
        aspect = h / max(w, 1)

        garment_rows = opaque[r_min:r_max + 1, :]
        total_rows = garment_rows.shape[0]
        if total_rows < 10:
            return aspect, False, True

        # Width profile: number of opaque pixels per row
        row_widths = garment_rows.sum(axis=1).astype(np.float32)

        # Split into upper, middle, lower thirds
        third = total_rows // 3
        upper_section = row_widths[:third]
        middle_section = row_widths[third:2*third]
        lower_section = row_widths[2*third:]

        upper_avg = float(upper_section.mean())
        middle_avg = float(middle_section.mean())
        lower_avg = float(lower_section.mean())

        # --- Flare detection ---
        # Bottom is wider than top (A-line, flared dresses)
        flare_ratio = lower_avg / max(upper_avg, 1)
        has_flare = flare_ratio > 1.15

        # --- Waist pinch detection ---
        # Middle is narrower than both upper and lower (fitted dresses)
        max_outer = max(upper_avg, lower_avg)
        pinch_ratio = middle_avg / max(max_outer, 1)
        has_waist_pinch = pinch_ratio < 0.82

        # --- Width variance (straightness) ---
        # Tops are boxy: consistent width throughout.
        # Coefficient of variation of the width profile.
        mean_width = float(row_widths.mean())
        std_width = float(row_widths.std())
        cv = std_width / max(mean_width, 1)  # coefficient of variation

        # A straight garment has very low width variation (cv < 0.15)
        is_straight = cv < 0.15

        # --- Combined dress shape ---
        # Dress shape requires at least one structural indicator:
        # flare, waist pinch, or high width variation with length
        is_dress_shape = has_flare or has_waist_pinch or (cv > 0.22 and aspect > 1.3)

        return aspect, is_dress_shape, is_straight
    except Exception:
        return 1.0, False, True


def _clip_compare_tank_vs_overalls_vs_dress(image_bytes: bytes) -> tuple[str, float]:
    """Focused 3-way CLIP comparison: tank top, overalls, or dress? Returns (winner, confidence)."""
    from PIL import Image
    import numpy as np

    try:
        img = Image.open(io.BytesIO(image_bytes)).convert("RGBA")
        background = Image.new("RGB", img.size, (255, 255, 255))
        background.paste(img, mask=img.split()[3])
        img_rgb = background.resize((224, 224), Image.LANCZOS)
    except Exception:
        return "tank_top", 0.5

    try:
        model, processor = _get_clip()
    except Exception:
        return "tank_top", 0.5

    prompts = [
        "a sleeveless tank top or camisole, a short cropped garment ending at the waist with thin straps and no pockets or buttons on the front, no bib",
        "overalls or dungarees with thick shoulder straps, a bib front panel with pockets or metal snaps, and shorts or pants attached below the waist",
        "a sleeveless dress with thin straps, a long flowing garment extending well past the hips to the knees or ankles with a flared skirt portion",
    ]

    inputs = processor(text=prompts, images=img_rgb, return_tensors="pt", padding=True)

    import torch
    with torch.no_grad():
        outputs = model(**inputs)
        logits = outputs.logits_per_image[0].numpy()

    exp = np.exp(logits - logits.max())
    probs = exp / exp.sum()
    print(f"[DEBUG] 3-way CLIP: tank_top={probs[0]:.3f}, overalls={probs[1]:.3f}, dress={probs[2]:.3f}")

    has_legs = _has_leg_shape(image_bytes)
    if has_legs and float(probs[1]) > 0.30:
        return "overalls", float(probs[1])

    best = int(np.argmax(probs))
    return ["tank_top", "overalls", "dress"][best], float(probs[best])


def _clip_compare_dress_vs_romper(image_bytes: bytes) -> str:
    """Focused 2-way CLIP: is this a dress or a romper/playsuit?"""
    from PIL import Image
    import numpy as np

    try:
        img = Image.open(io.BytesIO(image_bytes)).convert("RGBA")
        background = Image.new("RGB", img.size, (255, 255, 255))
        background.paste(img, mask=img.split()[3])
        img_rgb = background.resize((224, 224), Image.LANCZOS)
    except Exception:
        return "dress"

    try:
        model, processor = _get_clip()
    except Exception:
        return "dress"

    prompts = [
        "a dress, a one-piece garment with a continuous skirt that flows unbroken from waist to hem, no separate leg openings",
        "a romper or playsuit, a one-piece garment with an elasticated waist and separate short legs or wide flared shorts at the bottom",
    ]

    inputs = processor(text=prompts, images=img_rgb, return_tensors="pt", padding=True)

    import torch
    with torch.no_grad():
        outputs = model(**inputs)
        logits = outputs.logits_per_image[0].numpy()

    exp = np.exp(logits - logits.max())
    probs = exp / exp.sum()
    print(f"[DEBUG] dress_vs_romper CLIP: dress={probs[0]:.3f}, romper={probs[1]:.3f}")

    return "romper" if float(probs[1]) > float(probs[0]) else "dress"


def _clip_compare_tank_vs_vest_vs_blouse(image_bytes: bytes) -> str:
    """Focused 4-way CLIP: tank top, vest, blouse, or t-shirt?"""
    from PIL import Image
    import numpy as np

    try:
        img = Image.open(io.BytesIO(image_bytes)).convert("RGBA")
        background = Image.new("RGB", img.size, (255, 255, 255))
        background.paste(img, mask=img.split()[3])
        img_rgb = background.resize((224, 224), Image.LANCZOS)
    except Exception:
        return "tank_top"

    try:
        model, processor = _get_clip()
    except Exception:
        return "tank_top"

    prompts = [
        "a sleeveless tank top or camisole with thin spaghetti straps, a stretchy knit fabric pulled over the head",
        "a sleeveless V-neck knit vest or waistcoat with no sleeves and no collar, a pullover vest with argyle or diamond pattern",
        "a feminine blouse with delicate sheer or silky fabric, ruffles, lace trim, or decorative details, a structured woven top with buttons",
        "a plain cotton t-shirt with a round crew neck and short sleeves, casual jersey knit fabric with no collar or buttons",
    ]

    inputs = processor(text=prompts, images=img_rgb, return_tensors="pt", padding=True)

    import torch
    with torch.no_grad():
        outputs = model(**inputs)
        logits = outputs.logits_per_image[0].numpy()

    exp = np.exp(logits - logits.max())
    probs = exp / exp.sum()
    print(f"[DEBUG] tank_vs_vest_vs_blouse CLIP: tank_top={probs[0]:.3f}, vest={probs[1]:.3f}, blouse={probs[2]:.3f}, tshirt={probs[3]:.3f}")

    best = int(np.argmax(probs))
    return ["tank_top", "vest", "blouse", "tshirt"][best]


def _clip_compare_hoodie_vs_jacket(original_bytes: bytes) -> str:
    """Focused CLIP comparison on the ORIGINAL image: hoodie or jacket?"""
    from PIL import Image
    import numpy as np

    try:
        img_rgb = Image.open(io.BytesIO(original_bytes)).convert("RGB")
        img_rgb = img_rgb.resize((224, 224), Image.LANCZOS)
    except Exception:
        return "Jacket"

    try:
        model, processor = _get_clip()
    except Exception:
        return "Jacket"

    # Distinguish by neckline structure — the one feature CLIP reliably sees:
    # Pullover hoodie: small round neckline opening, no front split, hood behind neck
    # Jacket: front opening splits the garment top-to-bottom, shirt collar or lapels
    prompts = [
        "a pullover top with a small round neckline opening, a hood folded at the back, and drawstring cords at the center front, no front zipper or buttons",
        "a jacket or shirt that opens fully down the front with buttons or a zipper, with a flat collar or lapels spread at the shoulders",
    ]

    import torch
    inputs = processor(text=prompts, images=img_rgb, return_tensors="pt", padding=True)
    with torch.no_grad():
        outputs = model(**inputs)
        logits = outputs.logits_per_image[0].numpy()

    exp = np.exp(logits - logits.max())
    probs = exp / exp.sum()
    hoodie_score = float(probs[0])
    jacket_score = float(probs[1])
    print(f"[DEBUG] hoodie_vs_jacket: pullover_hood={probs[0]:.3f}, open_front={probs[1]:.3f}")
    return "Hoodie" if hoodie_score > jacket_score else "Jacket"


def _clip_detect_multiple_items(image_bytes: bytes) -> bool:
    """
    Detect multiple items by looking at the ORIGINAL image (before bg removal)
    for a horizontal band where garment coverage drops sharply in the centre.
    Uses per-row "dark pixel fraction" — garment rows have many dark pixels,
    gap rows (background showing) have few.
    """
    from PIL import Image
    import numpy as np

    try:
        img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
        target_w = 200
        scale = target_w / max(img.width, 1)
        if scale < 1.0:
            img = img.resize((target_w, int(img.height * scale)), Image.LANCZOS)
        arr = np.array(img).astype(np.float32)
    except Exception:
        return False

    h, w, _ = arr.shape
    if h < 50:
        return False

    brightness = arr.mean(axis=2)

    # Sample 4 corner patches to estimate background brightness
    patch = max(5, h // 10)
    corners = np.concatenate([
        brightness[:patch, :patch].ravel(),
        brightness[:patch, -patch:].ravel(),
        brightness[-patch:, :patch].ravel(),
        brightness[-patch:, -patch:].ravel(),
    ])
    bg_brightness = float(np.median(corners))

    # A "dark" pixel is one significantly darker than the background
    # (i.e., it's part of a garment)
    dark_thresh = bg_brightness * 0.55
    is_dark = brightness < dark_thresh

    # Per-row: fraction of dark pixels in the centre 60% of the image
    col_start = int(w * 0.20)
    col_end = int(w * 0.80)
    centre_dark = is_dark[:, col_start:col_end]
    centre_w = col_end - col_start
    row_dark_frac = centre_dark.sum(axis=1) / centre_w

    # Find vertical extent of garment: rows where >30% of centre is dark
    garment_rows = row_dark_frac > 0.30
    if not garment_rows.any():
        return False

    first_garment = int(np.argmax(garment_rows))
    last_garment = int(h - 1 - np.argmax(garment_rows[::-1]))
    garment_height = last_garment - first_garment
    if garment_height < 30:
        return False

    # Search the middle 50% of the garment (25%-75%) for gap rows
    search_start = first_garment + int(garment_height * 0.25)
    search_end = first_garment + int(garment_height * 0.75)
    search_frac = row_dark_frac[search_start:search_end]

    if len(search_frac) < 5:
        return False

    # Strategy A: absolute gap — rows with <15% dark pixels
    is_gap_row = search_frac < 0.15
    gap_runs = []
    current_run = 0
    for is_gap in is_gap_row:
        if is_gap:
            current_run += 1
        else:
            if current_run > 0:
                gap_runs.append(current_run)
                current_run = 0
    if current_run > 0:
        gap_runs.append(current_run)

    significant_gaps = [g for g in gap_runs if g >= 2]

    print(f"[DEBUG] Original-image gap check: bg_bright={bg_brightness:.0f}, "
          f"dark_thresh={dark_thresh:.0f}, garment_h={garment_height}, "
          f"gap_runs={gap_runs}, significant={significant_gaps}")

    if significant_gaps:
        return True

    # Strategy B: relative constriction — even if items overlap in the centre,
    # look for rows where dark coverage drops significantly vs surrounding rows.
    # This catches partially overlapping stacked items.
    avg_coverage = float(search_frac.mean())
    if avg_coverage < 0.20:
        return False

    # Find the minimum coverage in the search zone
    # Use a sliding window of 3 rows to smooth noise
    if len(search_frac) >= 3:
        smoothed = np.convolve(search_frac, np.ones(3) / 3, mode='valid')
    else:
        smoothed = search_frac

    min_coverage = float(smoothed.min())
    constriction_ratio = min_coverage / avg_coverage

    print(f"[DEBUG] Original-image constriction: avg_coverage={avg_coverage:.2f}, "
          f"min_coverage={min_coverage:.2f}, ratio={constriction_ratio:.2f}")

    # If coverage drops to less than 75% of the average, it's a junction
    # between two items (even with partial overlap at the waist area)
    if constriction_ratio < 0.75:
        return True

    return False


def _detect_two_item_color_split(image_bytes: bytes) -> bool:
    """
    Detect if an image contains two separate clothing items stacked vertically
    by checking for a sharp colour difference between the upper and lower halves.
    A real jumpsuit/one-piece has consistent colouring throughout; two items
    (shirt + pants) will show a distinct colour boundary.
    """
    from PIL import Image
    import numpy as np

    try:
        img = Image.open(io.BytesIO(image_bytes)).convert("RGBA")
        arr = np.array(img)
        alpha = arr[:, :, 3]
        rgb = arr[:, :, :3].astype(np.float32)

        opaque = alpha > 30
        rows_any = np.any(opaque, axis=1)
        if not rows_any.any():
            return False

        r_min = int(np.argmax(rows_any))
        r_max = int(len(rows_any) - 1 - np.argmax(rows_any[::-1]))
        garment_h = r_max - r_min + 1
        if garment_h < 40:
            return False

        # Split into upper 40% and lower 40% (skip the middle 20% transition zone)
        upper_end = r_min + int(garment_h * 0.40)
        lower_start = r_min + int(garment_h * 0.60)

        upper_mask = opaque[r_min:upper_end, :]
        lower_mask = opaque[lower_start:r_max + 1, :]
        upper_rgb = rgb[r_min:upper_end, :]
        lower_rgb = rgb[lower_start:r_max + 1, :]

        upper_pixels = upper_rgb[upper_mask]
        lower_pixels = lower_rgb[lower_mask]

        if len(upper_pixels) < 50 or len(lower_pixels) < 50:
            return False

        upper_mean = upper_pixels.mean(axis=0)
        lower_mean = lower_pixels.mean(axis=0)

        # Euclidean distance in RGB space between average colours
        color_dist = float(np.linalg.norm(upper_mean - lower_mean))

        # Also check standard deviation within each half — a patterned jumpsuit
        # might have high inter-half difference but also high intra-half variance
        upper_std = float(upper_pixels.std(axis=0).mean())
        lower_std = float(lower_pixels.std(axis=0).mean())
        avg_intra_std = (upper_std + lower_std) / 2

        print(f"[DEBUG] two-item color split: dist={color_dist:.1f}, intra_std={avg_intra_std:.1f}")

        # If the colour distance between halves is large AND each half is
        # relatively uniform (low intra-std), it's two separate solid items.
        # Threshold: distance > 50 RGB units with relatively uniform halves
        if color_dist > 50 and avg_intra_std < 60:
            return True

        # Relaxed check: very large colour difference regardless of variance
        if color_dist > 90:
            return True

    except Exception:
        pass

    return False


def _classify_and_occasions(image_bytes: bytes, original_bytes: bytes | None = None) -> tuple[str, str, list[str]]:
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

    if confidence < 0.08:
        category, sub_category = "", ""
    else:
        _, category, sub_category = _CLIP_LABELS[best_idx]

    print(f"[DEBUG] CLIP raw: category={category}, sub={sub_category}, confidence={confidence:.3f}")

    # Multi-item rejection: when CLIP says Jumpsuit/Romper, verify it's not
    # actually two separate items placed together. Skip for Overalls — they
    # genuinely have straps with visible gaps which is their normal structure.
    if category == "Jumpsuits" and sub_category != "Overalls":
        _is_multi = _detect_two_item_color_split(image_bytes)
        _clip_check_bytes = original_bytes if original_bytes else image_bytes
        _is_multi_clip = _clip_detect_multiple_items(_clip_check_bytes)
        if _is_multi or _is_multi_clip:
            print(f"[DEBUG] Jumpsuit rejected -> multi-item detected (color={_is_multi}, clip={_is_multi_clip})")
            return ("__MULTI_ITEM__", "", [])

    # Shape-based correction: distinguish tops from dresses using silhouette.
    # Skip for Tank Top — those go through the Tank Top vs Overalls check instead.
    if category == "Tops" and sub_category != "Tank Top":
        aspect, is_dress_shape, is_straight = _get_garment_shape(image_bytes)
        should_override = False
        if is_dress_shape and not is_straight and aspect >= 1.3:
            should_override = True
        elif aspect > 1.8 and not is_straight:
            should_override = True
        elif sub_category == "Shirt" and aspect > 1.5:
            should_override = True
        if should_override:
            dress_indices = [i for i, (_, cat, _) in enumerate(_CLIP_LABELS) if cat == "Dresses"]
            if dress_indices:
                best_dress_idx = max(dress_indices, key=lambda i: float(cat_probs[i]))
                _, category, sub_category = _CLIP_LABELS[best_dress_idx]

    # Reverse correction: if CLIP says Dress but shape is straight/boxy, it's a top
    if category == "Dresses":
        aspect, is_dress_shape, is_straight = _get_garment_shape(image_bytes)
        if is_straight and not is_dress_shape and aspect < 1.6:
            top_indices = [i for i, (_, cat, _) in enumerate(_CLIP_LABELS) if cat == "Tops"]
            if top_indices:
                best_top_idx = max(top_indices, key=lambda i: float(cat_probs[i]))
                _, category, sub_category = _CLIP_LABELS[best_top_idx]

    # Reverse correction: if CLIP says Dress but garment has leg splits, it's a jumpsuit.
    # Only apply if CLIP's jumpsuit score was already notable (>5%) — otherwise the
    # "leg shape" is just draped fabric or an irregular hem, not actual pant legs.
    if category == "Dresses" and _has_leg_shape(image_bytes):
        jump_indices = [i for i, (_, cat, _) in enumerate(_CLIP_LABELS) if cat == "Jumpsuits"]
        if jump_indices:
            best_jump_idx = max(jump_indices, key=lambda i: float(cat_probs[i]))
            jump_score = float(cat_probs[best_jump_idx])
            if jump_score > 0.05:
                _, category, sub_category = _CLIP_LABELS[best_jump_idx]
                print(f"[DEBUG] Dress->Jumpsuit override (leg shape detected, jump_score={jump_score:.3f}): {sub_category}")
            else:
                print(f"[DEBUG] Dress->Jumpsuit override SKIPPED (jump_score={jump_score:.3f} too low)")

    # Reverse correction: if CLIP says Dress with low confidence and the garment
    # is short with a waist pinch, run a dress vs romper CLIP check
    if category == "Dresses" and confidence < 0.45:
        _d_aspect, _d_is_dress, _ = _get_garment_shape(image_bytes)
        if _d_aspect < 1.6:
            _romper_result = _clip_compare_dress_vs_romper(image_bytes)
            if _romper_result == "romper":
                romper_indices = [i for i, (_, cat, sub) in enumerate(_CLIP_LABELS) if cat == "Jumpsuits" and sub == "Romper"]
                if romper_indices:
                    _, category, sub_category = _CLIP_LABELS[romper_indices[0]]
                    print(f"[DEBUG] Dress->Romper override")

    # Distinguish overalls from tank tops by length.
    # Second-pass CLIP: distinguish tank tops from overalls and dresses.
    # Short overalls and strappy dresses look similar to tank tops after bg removal.
    # Always run a focused 3-way CLIP comparison when CLIP picks a strappy top.
    if category == "Tops" and sub_category in ("Tank Top", "T-Shirt", "Blouse"):
        strap_result, strap_conf = _clip_compare_tank_vs_overalls_vs_dress(image_bytes)
        _shape_aspect, _is_dress_shape, _ = _get_garment_shape(image_bytes)
        print(f"[DEBUG] Tank/Overalls/Dress 3-way pass: result={strap_result}, conf={strap_conf:.3f}, aspect={_shape_aspect:.2f}")
        if strap_result == "overalls":
            jump_indices = [i for i, (_, cat, sub) in enumerate(_CLIP_LABELS) if cat == "Jumpsuits" and sub == "Overalls"]
            if jump_indices:
                _, category, sub_category = _CLIP_LABELS[jump_indices[0]]
        elif strap_result == "dress":
            if _shape_aspect >= 1.4 or (_is_dress_shape and strap_conf > 0.4):
                dress_indices = [i for i, (_, cat, _) in enumerate(_CLIP_LABELS) if cat == "Dresses"]
                if dress_indices:
                    best_dress_idx = max(dress_indices, key=lambda i: float(cat_probs[i]))
                    _, category, sub_category = _CLIP_LABELS[best_dress_idx]
            elif _shape_aspect < 1.2 and strap_conf < 0.4 and not _is_dress_shape:
                tank_indices = [i for i, (_, cat, sub) in enumerate(_CLIP_LABELS) if cat == "Tops" and sub == "Tank Top"]
                if tank_indices:
                    _, category, sub_category = _CLIP_LABELS[tank_indices[0]]
        elif strap_result == "tank_top":
            vest_blouse_result = _clip_compare_tank_vs_vest_vs_blouse(image_bytes)
            if vest_blouse_result == "vest":
                vest_indices = [i for i, (_, cat, sub) in enumerate(_CLIP_LABELS) if sub == "Vest"]
                if vest_indices:
                    _, category, sub_category = _CLIP_LABELS[vest_indices[0]]
            elif vest_blouse_result == "blouse":
                blouse_indices = [i for i, (_, cat, sub) in enumerate(_CLIP_LABELS) if sub == "Blouse"]
                if blouse_indices:
                    _, category, sub_category = _CLIP_LABELS[blouse_indices[0]]
            elif vest_blouse_result == "tshirt":
                tshirt_indices = [i for i, (_, cat, sub) in enumerate(_CLIP_LABELS) if sub == "T-Shirt"]
                if tshirt_indices:
                    _, category, sub_category = _CLIP_LABELS[tshirt_indices[0]]

    # Reverse correction: if CLIP says Bottoms/Skirt but the garment has thin
    # straps at top expanding into a body, it's a strappy one-piece (tank top or dress).
    # Use the 3-way CLIP to decide. Skip when initial confidence is very high.
    if category == "Bottoms" and sub_category == "Skirt" and confidence < 0.85:
        from PIL import Image as _PIL
        import numpy as _np
        try:
            _img = _PIL.open(io.BytesIO(image_bytes)).convert("RGBA")
            _alpha = _np.array(_img)[:, :, 3]
            _opaque = _alpha > 30
            _rows_any = _np.any(_opaque, axis=1)
            if _rows_any.any():
                _r_min = int(_np.argmax(_rows_any))
                _r_max = int(len(_rows_any) - 1 - _np.argmax(_rows_any[::-1]))
                _garment = _opaque[_r_min:_r_max + 1, :]
                _total_rows = _garment.shape[0]
                if _total_rows > 10:
                    _row_widths = _garment.sum(axis=1).astype(_np.float32)
                    _img_w = _garment.shape[1]
                    _top_20 = _row_widths[:max(1, _total_rows // 5)]
                    _mid_section = _row_widths[_total_rows // 4: 3 * _total_rows // 4]
                    _top_avg = float(_top_20.mean())
                    _mid_avg = float(_mid_section.mean())
                    _expansion = _mid_avg / max(_top_avg, 1)
                    _top_is_narrow = _top_avg < _img_w * 0.35
                    _body_is_wide = _mid_avg > _img_w * 0.40
                    _has_straps = (_expansion > 1.8 and _top_is_narrow and _body_is_wide) or (_top_avg > 0 and _top_avg < _img_w * 0.20)
                    if _has_straps:
                        _strap_result, _strap_conf = _clip_compare_tank_vs_overalls_vs_dress(image_bytes)
                        _aspect_ratio, _is_dress_shape_2, _ = _get_garment_shape(image_bytes)
                        print(f"[DEBUG] Skirt->strap 3-way: result={_strap_result}, conf={_strap_conf:.3f}, aspect={_aspect_ratio:.2f}")
                        if _strap_result == "dress" and (_aspect_ratio >= 1.4 or (_is_dress_shape_2 and _strap_conf > 0.6)):
                            dress_indices = [i for i, (_, cat, _) in enumerate(_CLIP_LABELS) if cat == "Dresses"]
                            if dress_indices:
                                best_dress_idx = max(dress_indices, key=lambda i: float(cat_probs[i]))
                                _, category, sub_category = _CLIP_LABELS[best_dress_idx]
                        elif _strap_result == "dress" and _aspect_ratio < 1.2 and _strap_conf < 0.6:
                            tank_indices = [i for i, (_, cat, sub) in enumerate(_CLIP_LABELS) if cat == "Tops" and sub == "Tank Top"]
                            if tank_indices:
                                _, category, sub_category = _CLIP_LABELS[tank_indices[0]]
                        elif _strap_result == "overalls":
                            jump_indices = [i for i, (_, cat, sub) in enumerate(_CLIP_LABELS) if cat == "Jumpsuits" and sub == "Overalls"]
                            if jump_indices:
                                _, category, sub_category = _CLIP_LABELS[jump_indices[0]]
                        else:
                            _is_spaghetti = (_top_avg / max(_img_w, 1)) < 0.08
                            if _is_spaghetti:
                                tank_indices = [i for i, (_, cat, sub) in enumerate(_CLIP_LABELS) if cat == "Tops" and sub == "Tank Top"]
                                if tank_indices:
                                    _, category, sub_category = _CLIP_LABELS[tank_indices[0]]
                            else:
                                top_indices = [i for i, (_, cat, _) in enumerate(_CLIP_LABELS) if cat == "Tops"]
                                if top_indices:
                                    best_top_idx = max(top_indices, key=lambda i: float(cat_probs[i]))
                                    _, category, sub_category = _CLIP_LABELS[best_top_idx]
        except Exception:
            pass

    # Correction: if CLIP says Skirt, run a focused 2-way CLIP comparison on the
    # original image to check if it's actually shorts. Shorts have a front fly
    # (zipper + buttons + belt loops); skirts have a continuous hem with no front fly.
    if category == "Bottoms" and sub_category == "Skirt" and original_bytes is not None:
        try:
            import torch
            import numpy as _np_sk
            from PIL import Image as _PIL_sk
            _sk_src = _PIL_sk.open(io.BytesIO(original_bytes)).convert("RGB").resize((224, 224), _PIL_sk.LANCZOS)
            _sk_model, _sk_proc = _get_clip()
            _sk_prompts = [
                "shorts or denim cut-offs with two separate leg openings, belt loops around the waistband, and a front fly with a zipper and buttons",
                "a skirt with a single continuous hem at the bottom, no front fly, no zipper on the front, no belt loops",
            ]
            _sk_inp = _sk_proc(text=_sk_prompts, images=_sk_src, return_tensors="pt", padding=True)
            with torch.no_grad():
                _sk_logits = _sk_model(**_sk_inp).logits_per_image[0].numpy()
            _sk_exp = _np_sk.exp(_sk_logits - _sk_logits.max())
            _sk_p = _sk_exp / _sk_exp.sum()
            print(f"[DEBUG] Skirt vs Shorts CLIP: shorts={_sk_p[0]:.3f}, skirt={_sk_p[1]:.3f}")
            if float(_sk_p[0]) > float(_sk_p[1]):
                shorts_indices = [i for i, (_, cat, sub) in enumerate(_CLIP_LABELS) if cat == "Bottoms" and sub == "Shorts"]
                if shorts_indices:
                    _, category, sub_category = _CLIP_LABELS[shorts_indices[0]]
                    print(f"[DEBUG] Skirt->Shorts override")
        except Exception:
            pass

    # Correction: if CLIP says Skirt but garment has a tall bodice/chest section,
    # it's a one-piece (dress or romper). A real skirt has no significant upper body.
    # Skip when initial confidence is very high.
    if category == "Bottoms" and sub_category == "Skirt" and confidence < 0.85:
        try:
            import numpy as _np_dr
            from PIL import Image as _PIL_dr
            _img_dr = _PIL_dr.open(io.BytesIO(image_bytes)).convert("RGBA")
            _alpha_dr = _np_dr.array(_img_dr)[:, :, 3]
            _op_dr = _alpha_dr > 30
            _rows_dr = _np_dr.any(_op_dr, axis=1)
            if _rows_dr.any():
                _r0_dr = int(_np_dr.argmax(_rows_dr))
                _r1_dr = int(len(_rows_dr) - 1 - _np_dr.argmax(_rows_dr[::-1]))
                _gar_dr = _op_dr[_r0_dr:_r1_dr + 1, :]
                _tr_dr = _gar_dr.shape[0]
                if _tr_dr >= 20:
                    _rw_dr = _gar_dr.sum(axis=1).astype(_np_dr.float32)
                    # Find the widest point (likely the skirt/hem area)
                    _max_w = float(_rw_dr.max())
                    # Check how much of the garment is above the widest section
                    _max_row = int(_np_dr.argmax(_rw_dr))
                    _upper_portion = _max_row / _tr_dr
                    # A dress/romper has at least 25% of height above the widest point
                    # A skirt's widest point is near the bottom, with only a thin waistband above
                    # Also check: top section is narrower than bottom (bodice vs hem)
                    _top_third = _rw_dr[:_tr_dr // 3]
                    _bot_third = _rw_dr[2 * _tr_dr // 3:]
                    _top_avg_dr = float(_top_third.mean())
                    _bot_avg_dr = float(_bot_third.mean())
                    # Detect one-piece: bodice with flared bottom, OR tall garment,
                    # OR waist pinch (narrowing in the middle)
                    _mid_third = _rw_dr[_tr_dr // 3: 2 * _tr_dr // 3]
                    _mid_avg_dr = float(_mid_third.mean())
                    _has_waist_pinch = _mid_avg_dr < max(_top_avg_dr, _bot_avg_dr) * 0.80
                    _has_bodice = _upper_portion > 0.20 and _top_avg_dr < _bot_avg_dr * 0.90
                    aspect_dr, is_dress_shape_dr, _ = _get_garment_shape(image_bytes)
                    # Tall garments (aspect > 1.3) are unlikely to be just a skirt
                    _is_tall = aspect_dr > 1.3
                    _should_check = _has_bodice or _has_waist_pinch or _is_tall
                    print(f"[DEBUG] Skirt bodice check: upper_portion={_upper_portion:.2f}, top_avg={_top_avg_dr:.1f}, mid_avg={_mid_avg_dr:.1f}, bot_avg={_bot_avg_dr:.1f}, has_bodice={_has_bodice}, waist_pinch={_has_waist_pinch}, aspect={aspect_dr:.2f}, should_check={_should_check}")
                    if _should_check:
                        # Use silhouette to decide: romper has leg split, dress doesn't
                        _has_legs = _has_leg_shape(image_bytes)
                        print(f"[DEBUG] Skirt->one-piece: has_legs={_has_legs}")
                        if _has_legs:
                            romper_indices = [i for i, (_, cat, sub) in enumerate(_CLIP_LABELS) if cat == "Jumpsuits" and sub == "Romper"]
                            if romper_indices:
                                _, category, sub_category = _CLIP_LABELS[romper_indices[0]]
                                print(f"[DEBUG] Skirt->Romper override")
                        else:
                            dress_indices = [i for i, (_, cat, _) in enumerate(_CLIP_LABELS) if cat == "Dresses"]
                            if dress_indices:
                                best_dress_idx = max(dress_indices, key=lambda i: float(cat_probs[i]))
                                _, category, sub_category = _CLIP_LABELS[best_dress_idx]
                                print(f"[DEBUG] Skirt->Dress override: {sub_category}")
        except Exception:
            pass

    # Correction: if CLIP says Tops/Cardigan but garment has no sleeves and is
    # short/wide (like a skirt), override to Skirt.
    if category == "Tops" and sub_category == "Cardigan":
        aspect, is_dress_shape, is_straight = _get_garment_shape(image_bytes)
        if aspect < 1.0:
            skirt_indices = [i for i, (_, cat, sub) in enumerate(_CLIP_LABELS) if cat == "Bottoms" and sub == "Skirt"]
            if skirt_indices:
                _, category, sub_category = _CLIP_LABELS[skirt_indices[0]]
        else:
            _cardigan_check = _clip_compare_tank_vs_vest_vs_blouse(image_bytes)
            if _cardigan_check == "vest":
                vest_indices = [i for i, (_, cat, sub) in enumerate(_CLIP_LABELS) if sub == "Vest"]
                if vest_indices:
                    _, category, sub_category = _CLIP_LABELS[vest_indices[0]]

    # Correction: if CLIP says Overalls, check the silhouette first.
    # A strapless tube dress has a uniformly wide top edge (no straps) → top_ratio ≈ 1.0.
    # Overalls have narrow straps at the very top of the tight-cropped silhouette → top_ratio < 0.5.
    if category == "Jumpsuits" and sub_category == "Overalls":
        _override_to_dress = False
        try:
            import numpy as _np2
            from PIL import Image as _PIL2
            _sil = _PIL2.open(io.BytesIO(image_bytes)).convert("RGBA")
            _alpha2 = _np2.array(_sil)[:, :, 3]
            _op2 = _alpha2 > 30
            _rany2 = _np2.any(_op2, axis=1)
            if _rany2.any():
                _r0 = int(_np2.argmax(_rany2))
                _r1 = int(len(_rany2) - 1 - _np2.argmax(_rany2[::-1]))
                _gop = _op2[_r0:_r1 + 1, :]
                _tr = _gop.shape[0]
                if _tr >= 20:
                    _rw = _gop.sum(axis=1).astype(_np2.float32)
                    _top10 = _rw[:max(1, _tr // 10)]
                    _mid = _rw[_tr // 3: 2 * _tr // 3]
                    _top_avg = float(_top10.mean())
                    _mid_avg = float(_mid.mean())
                    _top_ratio = _top_avg / max(_mid_avg, 1)
                    print(f"[DEBUG] Overalls silhouette: top_ratio={_top_ratio:.3f} (top={_top_avg:.1f}, mid={_mid_avg:.1f})")
                    # Wide top = strapless (tube dress); narrow top = has straps = overalls
                    if _top_ratio > 0.50:
                        _override_to_dress = True
        except Exception:
            pass

        # CLIP 3-way: overalls vs dress vs jacket (use original image)
        _override_target = None
        if original_bytes is not None:
            try:
                _src = _PIL2.open(io.BytesIO(original_bytes)).convert("RGB").resize((224, 224), _PIL2.LANCZOS)
                _model, _proc = _get_clip()
                _prompts = [
                    "overalls or dungarees with two thick shoulder straps and a bib chest panel covering the upper torso, with pockets on the bib",
                    "a strapless tube dress or bandeau dress with no shoulder straps, the top edge is a straight band across the chest with no bib or chest panel",
                    "a jacket or denim jacket with a collar, long sleeves, and buttons or a zipper down the front",
                ]
                import torch
                _inp = _proc(text=_prompts, images=_src, return_tensors="pt", padding=True)
                with torch.no_grad():
                    _logits = _model(**_inp).logits_per_image[0].numpy()
                _exp = _np2.exp(_logits - _logits.max())
                _p = _exp / _exp.sum()
                print(f"[DEBUG] Overalls vs dress vs jacket CLIP: overalls={_p[0]:.3f}, dress={_p[1]:.3f}, jacket={_p[2]:.3f}")
                _best_ov = int(_np2.argmax(_p))
                if _best_ov == 1:
                    _override_target = "dress"
                elif _best_ov == 2:
                    _override_target = "jacket"
            except Exception:
                pass

        if _override_to_dress or _override_target == "dress":
            dress_indices = [i for i, (_, cat, _) in enumerate(_CLIP_LABELS) if cat == "Dresses"]
            if dress_indices:
                best_dress_idx = max(dress_indices, key=lambda i: float(cat_probs[i]))
                _, category, sub_category = _CLIP_LABELS[best_dress_idx]
                print(f"[DEBUG] Overalls->Dress override: {sub_category}")
        elif _override_target == "jacket":
            jacket_indices = [i for i, (_, cat, sub) in enumerate(_CLIP_LABELS) if sub == "Jacket"]
            if jacket_indices:
                _, category, sub_category = _CLIP_LABELS[jacket_indices[0]]
                print(f"[DEBUG] Overalls->Jacket override")

    # Correction: if CLIP says Jacket, run a focused comparison on the original
    # image to check if it's actually a hoodie (bg removal can obscure hoods).
    if category == "Outerwear" and sub_category in ("Jacket", "Parka") and original_bytes is not None:
        result = _clip_compare_hoodie_vs_jacket(original_bytes)
        if result == "Hoodie":
            hoodie_indices = [i for i, (_, cat, sub) in enumerate(_CLIP_LABELS) if cat == "Tops" and sub == "Hoodie"]
            if hoodie_indices:
                _, category, sub_category = _CLIP_LABELS[hoodie_indices[0]]

    # Validate subcategory belongs to the detected main category.
    if category and sub_category:
        valid_subs = [sub for _, cat, sub in _CLIP_LABELS if cat == category]
        if sub_category not in valid_subs:
            cat_indices = [i for i, (_, cat, _) in enumerate(_CLIP_LABELS) if cat == category]
            if cat_indices:
                best_cat_idx = max(cat_indices, key=lambda i: float(cat_probs[i]))
                sub_category = _CLIP_LABELS[best_cat_idx][2]

    # Occasion: softmax over occasion prompts only
    occ_logits = all_probs[cat_count:]
    occ_exp = np.exp(occ_logits - occ_logits.max())
    occ_probs = occ_exp / occ_exp.sum()

    scores: dict[str, float] = {}
    for i, prob in enumerate(occ_probs):
        scores[_OCCASION_PROMPTS[i][1]] = float(prob)

    if sub_category and sub_category in _SUBTYPE_OCCASIONS:
        for occ in _SUBTYPE_OCCASIONS[sub_category]:
            scores[occ] = scores.get(occ, 0) + 0.1

    occasions = [occ for occ, score in scores.items() if score > 0.15]
    if not occasions:
        occasions = _SUBTYPE_OCCASIONS.get(sub_category, ["Casual"])

    return (category, sub_category, occasions)


def _classify_with_nemotron(image_bytes: bytes) -> dict | None:
    """
    Use Nemotron (nvidia/nemotron-nano-12b-v2-vl) via OpenRouter to classify clothing from the image.
    Returns a dict with category, subCategory, colors, occasions, pattern, styles
    or None if OpenRouter is unavailable or the API key is not set.
    """
    import json
    import os
    import httpx

    api_key = os.environ.get("OPENROUTER_API_KEY", "")
    if not api_key:
        print("[DEBUG] OPENROUTER_API_KEY not set, falling back to CLIP")
        return None

    img_b64 = base64.b64encode(image_bytes).decode("utf-8")

    prompt = """Look at this clothing item photo. Analyze and return ONLY a JSON object (no markdown, no explanation):

{
  "category": one of: "Tops", "Bottoms", "Dresses", "Jumpsuits", "Outerwear",
  "subCategory": one of: "T-Shirt", "Blouse", "Sweater", "Tank Top", "Hoodie", "Cardigan", "Shirt", "Jeans", "Trousers", "Skirt", "Shorts", "Leggings", "Joggers", "Overalls", "Romper", "Jumpsuit", "Maxi", "Mini", "Midi", "Bodycon", "A-Line", "Wrap", "Jacket", "Coat", "Blazer", "Vest", "Parka",
  "colors": array of 1-3 main colors from: "Black", "White", "Gray", "Beige", "Brown", "Pink", "Red", "Orange", "Yellow", "Green", "Blue", "Navy", "Purple", "Lavender", "Teal", "Cream",
  "pattern": one of: "Solid", "Striped", "Floral", "Graphic", "Patterned",
  "occasions": array of 1-3 from: "Casual", "Work", "Formal", "Party", "Sports", "Travel", "Festive",
  "multipleItems": true if the image contains MORE THAN ONE separate clothing item (e.g. a shirt AND pants placed together), false if it's a single garment
}

Rules:
- Tank Top = sleeveless, thin straps or no sleeves, short (ends at waist)
- Dress = one piece extending past hips with a skirt portion
- Overalls = has bib chest panel with shoulder straps + pants/shorts attached
- Hoodie = MUST have a visible hood attached
- Vest = sleeveless outerwear with zipper or buttons, worn as outer layer
- If garment has straps and is LONG (past hips), it's a Dress not a Tank Top
- Only report the most prominent 1-2 colors"""

    try:
        resp = httpx.post(
            "https://openrouter.ai/api/v1/chat/completions",
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
            },
            json={
                "model": "nvidia/nemotron-nano-12b-v2-vl:free",
                "messages": [
                    {
                        "role": "user",
                        "content": [
                            {"type": "text", "text": prompt},
                            {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{img_b64}"}},
                        ],
                    }
                ],
                "temperature": 0.1,
                "max_tokens": 600,
            },
            timeout=30.0,
        )

        if resp.status_code == 429:
            print("[DEBUG] Nemotron rate-limited, falling back to CLIP")
            return None
        if resp.status_code != 200:
            print(f"[DEBUG] Nemotron/OpenRouter error: status={resp.status_code}, body={resp.text[:200]}")
            return None

        response_text = resp.json()["choices"][0]["message"]["content"]
        print(f"[DEBUG] Nemotron raw response: {response_text[:200]}")

        # Extract JSON from response (handle markdown code blocks)
        json_str = response_text.strip()
        if "```" in json_str:
            json_str = json_str.split("```")[1]
            if json_str.startswith("json"):
                json_str = json_str[4:]
            json_str = json_str.strip()
        start = json_str.find("{")
        end = json_str.rfind("}") + 1
        if start >= 0 and end > start:
            json_str = json_str[start:end]

        result = json.loads(json_str)
        print(f"[DEBUG] Nemotron parsed: category={result.get('category')}, sub={result.get('subCategory')}, colors={result.get('colors')}")
        return result

    except httpx.TimeoutException:
        print("[DEBUG] Nemotron/OpenRouter timed out, falling back to CLIP")
        return None
    except json.JSONDecodeError as e:
        print(f"[DEBUG] Nemotron parse error: {e}")
        return None
    except Exception as e:
        print(f"[DEBUG] Nemotron unexpected error: {e}")
        return None


def _analyze_clothing(image_bytes: bytes, original_bytes: bytes | None = None) -> dict:
    # Try Nemotron (OpenRouter) first, fall back to CLIP if unavailable
    _nemotron_src = original_bytes if original_bytes else image_bytes
    nemotron_result = _classify_with_nemotron(_nemotron_src)

    if nemotron_result and nemotron_result.get("multipleItems"):
        return {"__multi_item__": True}

    if nemotron_result and nemotron_result.get("category"):
        category = nemotron_result.get("category", "")
        sub_category = nemotron_result.get("subCategory", "")
        colors = nemotron_result.get("colors", [])
        pattern = nemotron_result.get("pattern", "Solid")
        occasions = nemotron_result.get("occasions", ["Casual"])
        styles = _infer_styles(sub_category, colors)
    else:
        # Fallback to CLIP-based classification
        colors = _extract_colors(image_bytes, n=3)
        category, sub_category, occasions = _classify_and_occasions(image_bytes, original_bytes=original_bytes)

        if category == "__MULTI_ITEM__":
            return {"__multi_item__": True}

        pattern = _detect_pattern(image_bytes)
        styles = _infer_styles(sub_category, colors)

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

    if processed_bytes is None:
        return {"success": False, "item": {}, "visibilityOk": False,
                "visibilityMessage": _BG_REMOVAL_REJECT_MSG}

    classification_bytes = _tight_crop(processed_bytes)
    item = _analyze_clothing(classification_bytes, original_bytes=image_bytes)

    if item.get("__multi_item__"):
        return {
            "success": True,
            "item": {},
            "visibilityOk": False,
            "visibilityMessage": (
                "This photo appears to contain more than one clothing item. "
                "Please upload one item per photo (e.g. tops and bottoms separately)."
            ),
        }

    processed_bytes = _auto_crop(processed_bytes)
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

    if processed is None:
        return {
            "success": True,
            "imageBase64": None,
            "mimeType": "image/png",
            "quality": quality,
            "visibilityOk": False,
            "visibilityMessage": _BG_REMOVAL_REJECT_MSG,
        }

    visibility_ok, visibility_msg = _check_garment_visibility(processed)
    processed = _auto_crop(processed)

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

    if processed_bytes is None:
        return {
            "success": True,
            "quality": quality,
            "processedImageBase64": None,
            "mimeType": "image/png",
            "item": {},
            "visibilityOk": False,
            "visibilityMessage": _BG_REMOVAL_REJECT_MSG,
        }

    visibility_ok, visibility_msg = _check_garment_visibility(processed_bytes)
    classification_bytes = _tight_crop(processed_bytes)
    item = _analyze_clothing(classification_bytes, original_bytes=image_bytes)

    if item.get("__multi_item__"):
        return {
            "success": True,
            "quality": quality,
            "processedImageBase64": None,
            "mimeType": "image/png",
            "item": {},
            "visibilityOk": False,
            "visibilityMessage": (
                "This photo appears to contain more than one clothing item. "
                "Please upload one item per photo (e.g. tops and bottoms separately)."
            ),
        }

    processed_bytes = _auto_crop(processed_bytes)
    processed_b64 = base64.b64encode(processed_bytes).decode()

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

    import traceback as _tb
    try:
        processed = _remove_background(image_bytes)
    except Exception as exc:
        print(f"[ERROR] remove-bg-from-url failed: {exc}")
        _tb.print_exc()
        raise HTTPException(status_code=500, detail=f"Background removal failed: {exc}")

    if processed is None:
        raise HTTPException(status_code=422, detail=_BG_REMOVAL_REJECT_MSG)

    processed = _auto_crop(processed)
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
    Uses inference lock to prevent OOM when processing batch uploads.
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

    def _do_inference():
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

        if processed_bytes is None:
            return {
                "success": True,
                "quality": quality,
                "item": {},
                "visibilityOk": False,
                "visibilityMessage": _BG_REMOVAL_REJECT_MSG,
            }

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

        # 4. Always tight-crop for CLIP classification (matches original behavior)
        classification_bytes = _tight_crop(processed_bytes)

        # Try Nemotron (OpenRouter) first, fall back to CLIP
        nemotron_result = _classify_with_nemotron(image_bytes)
        if nemotron_result and nemotron_result.get("multipleItems"):
            return {
                "success": True,
                "quality": quality,
                "item": {},
                "visibilityOk": False,
                "visibilityMessage": (
                    "This photo appears to contain more than one clothing item. "
                    "Please upload one item per photo (e.g. tops and bottoms separately)."
                ),
            }

        if nemotron_result and nemotron_result.get("category"):
            category = nemotron_result.get("category", "")
            sub_category = nemotron_result.get("subCategory", "")
            colors = nemotron_result.get("colors", [])
            occasions = nemotron_result.get("occasions", ["Casual"])
        else:
            colors = _extract_colors(classification_bytes, n=3)
            category, sub_category, occasions = _classify_and_occasions(classification_bytes, original_bytes=image_bytes)

            if category == "__MULTI_ITEM__":
                return {
                    "success": True,
                    "quality": quality,
                    "item": {},
                    "visibilityOk": False,
                    "visibilityMessage": (
                        "This photo appears to contain more than one clothing item. "
                        "Please upload one item per photo (e.g. tops and bottoms separately)."
                    ),
                }

        styles = _infer_styles(sub_category, colors)

        # 5. Smart crop for display/storage (skip if garment already fills frame)
        processed_bytes = _auto_crop(processed_bytes)
        primary_color = colors[0] if colors else "Unknown"

        item = {
            "name": f"{primary_color} {sub_category}".strip() if sub_category else "",
            "category": category,
            "subCategory": sub_category,
            "colors": colors,
            "occasions": occasions,
            "styles": styles,
        }

        processed_b64 = base64.b64encode(processed_bytes).decode()

        return {
            "success": True,
            "quality": quality,
            "item": item,
            "visibilityOk": visibility_ok,
            "visibilityMessage": visibility_msg,
            "processedImageBase64": processed_b64,
            "mimeType": "image/png",
        }

    loop = asyncio.get_event_loop()
    result = await loop.run_in_executor(None, lambda: _inference_lock_wrapper(_do_inference))
    return result


def _inference_lock_wrapper(fn):
    with _inference_lock:
        return fn()
