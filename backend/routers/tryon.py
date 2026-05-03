"""
Virtual try-on router.

POST /tryon/mix-and-match
  - body: multipart form — `body_photo` (image file) + `item_ids` (JSON list of wardrobe item IDs)
  - Fetches those wardrobe items from DB, downloads their images, removes bg,
    composites each garment onto the body photo at the correct zone.
  - Returns: { compositeBase64, mimeType }

POST /tryon/recommend
  - body: multipart form — `body_photo` (image file) + `occasion` (str)
  - Fetches all wardrobe items for the user, runs outfit recommendation engine,
    composites each recommended outfit onto the body photo.
  - Returns: { outfits: [{ id, name, occasion, itemIds, compositeBase64 }] }
"""

from fastapi import APIRouter, Depends, UploadFile, File, Form
from typing import Optional
import io, base64, json, httpx

from auth import get_user_id
from db import get_wardrobe_items

router = APIRouter()


# ─────────────────────────────────────────────────────────────────────────────
# Overlay zone definitions (fraction of body image dimensions)
# Matches the zones used in the frontend overlays
# ─────────────────────────────────────────────────────────────────────────────

_ZONES: dict[str, dict] = {
    "full":      {"top": 0.08, "left": 0.08, "width": 0.84, "height": 0.70},
    "outerwear": {"top": 0.07, "left": 0.06, "width": 0.88, "height": 0.52},
    "top":       {"top": 0.10, "left": 0.10, "width": 0.80, "height": 0.40},
    "bottom":    {"top": 0.48, "left": 0.10, "width": 0.80, "height": 0.36},
    "shoes":     {"top": 0.82, "left": 0.15, "width": 0.70, "height": 0.16},
    "bag":       {"top": 0.45, "left": 0.62, "width": 0.34, "height": 0.28},
    "acc":       {"top": 0.04, "left": 0.62, "width": 0.30, "height": 0.18},
}

_CAT_TO_SLOT: dict[str, str] = {
    "tops": "top", "top": "top",
    "bottoms": "bottom", "bottom": "bottom",
    "dresses": "full", "dress": "full",
    "outerwear": "outerwear",
    "shoes": "shoes",
    "bags": "bag", "bag": "bag",
    "accessories": "acc", "accessory": "acc",
}

# Render order: back-to-front
_RENDER_ORDER = ["full", "bottom", "top", "outerwear", "shoes", "bag", "acc"]


# ─────────────────────────────────────────────────────────────────────────────
# Image helpers
# ─────────────────────────────────────────────────────────────────────────────

def _fetch_image_bytes(url: str) -> bytes:
    resp = httpx.get(url, timeout=15, follow_redirects=True)
    resp.raise_for_status()
    return resp.content


def _remove_bg(image_bytes: bytes) -> bytes:
    from rembg import remove, new_session
    from PIL import Image
    session = new_session("u2net")
    result = remove(image_bytes, session=session)
    img = Image.open(io.BytesIO(result)).convert("RGBA")
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def _composite(body_bytes: bytes, garments: list[tuple[str, bytes]]) -> bytes:
    """
    Paste each garment (RGBA PNG) onto the body photo at the correct zone.
    `garments` is a list of (slot, image_bytes) tuples, already in render order.

    The body image is kept as RGBA during compositing so alpha channels work,
    then converted to JPEG for the final output to keep payload small.
    """
    from PIL import Image

    body = Image.open(io.BytesIO(body_bytes)).convert("RGBA")
    bw, bh = body.size

    for slot, garment_bytes in garments:
        zone = _ZONES.get(slot)
        if not zone:
            continue

        left   = int(zone["left"]   * bw)
        top    = int(zone["top"]    * bh)
        zoneW  = int(zone["width"]  * bw)
        zoneH  = int(zone["height"] * bh)

        try:
            garment = Image.open(io.BytesIO(garment_bytes)).convert("RGBA")
        except Exception:
            continue

        # Fit garment into zone preserving aspect ratio (contain)
        gw, gh = garment.size
        scale = min(zoneW / max(gw, 1), zoneH / max(gh, 1))
        new_gw = int(gw * scale)
        new_gh = int(gh * scale)
        garment = garment.resize((new_gw, new_gh), Image.LANCZOS)

        # Centre within zone
        paste_x = left + (zoneW - new_gw) // 2
        paste_y = top  + (zoneH - new_gh) // 2

        # Mute the body zone slightly so garment stands out
        mute = Image.new("RGBA", (zoneW, zoneH), (230, 225, 225, 130))
        body.alpha_composite(mute, dest=(left, top))

        # Paste garment using its own alpha as mask
        body.alpha_composite(garment, dest=(paste_x, paste_y))

    # Convert to JPEG for smaller response
    final = body.convert("RGB")
    buf = io.BytesIO()
    final.save(buf, format="JPEG", quality=85)
    return buf.getvalue()


# ─────────────────────────────────────────────────────────────────────────────
# Outfit recommendation engine (same logic as outfits.py but returns item dicts)
# ─────────────────────────────────────────────────────────────────────────────

_COLOR_COMPAT: set[frozenset] = {
    frozenset({"Black", "White"}), frozenset({"Black", "Red"}),
    frozenset({"Black", "Pink"}),  frozenset({"Black", "Blue"}),
    frozenset({"Navy",  "White"}), frozenset({"Navy", "Beige"}),
    frozenset({"Navy",  "Gray"}),  frozenset({"White", "Blue"}),
    frozenset({"White", "Beige"}), frozenset({"Gray", "Pink"}),
    frozenset({"Gray",  "Blue"}),  frozenset({"Beige", "Brown"}),
    frozenset({"Beige", "Green"}), frozenset({"Pink", "White"}),
    frozenset({"Blue",  "White"}), frozenset({"Blue", "Yellow"}),
    frozenset({"Lavender", "White"}), frozenset({"Teal", "White"}),
}


def _slot_for(item: dict) -> str:
    cat = (item.get("subCategory") or item.get("category") or "").lower().strip()
    return _CAT_TO_SLOT.get(cat, _CAT_TO_SLOT.get(item.get("category", "").lower(), "other"))


def _compat(a: dict, b: dict) -> bool:
    ac = set(a.get("colors") or [])
    bc = set(b.get("colors") or [])
    if ac & bc:
        return True
    for ca in ac:
        for cb in bc:
            if frozenset({ca, cb}) in _COLOR_COMPAT:
                return True
    return not ac or not bc


def _build_outfits(items: list[dict], occasion: str, max_outfits: int = 3) -> list[list[dict]]:
    buckets: dict[str, list[dict]] = {}
    for item in items:
        s = _slot_for(item)
        buckets.setdefault(s, []).append(item)

    import random
    def shuffled(key: str) -> list[dict]:
        lst = list(buckets.get(key, []))
        random.shuffle(lst)
        return lst

    tops      = shuffled("top")
    bottoms   = shuffled("bottom")
    dresses   = shuffled("full")
    outerwear = shuffled("outerwear")
    shoes     = shuffled("shoes")
    bags      = shuffled("bag")
    accs      = shuffled("acc")

    def pick(lst: list[dict]) -> Optional[dict]:
        return lst[0] if lst else None

    results: list[list[dict]] = []
    used: set[frozenset] = set()

    def add(pieces: list) -> bool:
        valid = [p for p in pieces if p]
        if len(valid) < 1:
            return False
        key = frozenset(p["id"] for p in valid)
        if key in used:
            return False
        used.add(key)
        results.append(valid)
        return True

    # Dress outfits
    for d in dresses:
        if len(results) >= max_outfits:
            break
        pieces = [d]
        for sh in shoes:
            if _compat(d, sh):
                pieces.append(sh); break
        for bg in bags:
            if _compat(d, bg):
                pieces.append(bg); break
        add(pieces)

    # Top + bottom combos
    for t in tops:
        for b in bottoms:
            if len(results) >= max_outfits:
                break
            if not _compat(t, b):
                continue
            pieces = [t, b]
            for sh in shoes:
                if _compat(t, sh) or _compat(b, sh):
                    pieces.append(sh); break
            for bg in bags:
                if _compat(t, bg):
                    pieces.append(bg); break
            add(pieces)
        if len(results) >= max_outfits:
            break

    # Outerwear layered
    for ow in outerwear:
        if len(results) >= max_outfits:
            break
        t = pick(tops); b = pick(bottoms)
        pieces = [p for p in [ow, t, b, pick(shoes)] if p]
        add(pieces)

    # Fallback: single best items
    if not results:
        for item in items[:max_outfits]:
            add([item])

    return results[:max_outfits]


_OUTFIT_NAMES = [
    "Everyday Chic", "Street Style", "Weekend Casual",
    "Smart Casual", "Fresh Look", "Effortless Glam",
    "Boho Dream", "Layered Look", "Date Night Ready",
]


# ─────────────────────────────────────────────────────────────────────────────
# Endpoints
# ─────────────────────────────────────────────────────────────────────────────

@router.post("/mix-and-match")
async def mix_and_match(
    body_photo: UploadFile = File(...),
    item_ids: str = Form(...),       # JSON-encoded list of wardrobe item IDs
    user_id: str = Depends(get_user_id),
):
    """
    Composite selected wardrobe items onto the user's body photo.
    Returns a single composited JPEG as base64.
    """
    body_bytes = await body_photo.read()
    ids: list[str] = json.loads(item_ids)

    # Fetch all wardrobe items and filter to requested IDs
    all_items = get_wardrobe_items(user_id)
    id_map = {i["id"]: i for i in all_items}
    selected = [id_map[i] for i in ids if i in id_map]

    # Group by render slot — one item per slot (first wins)
    slot_map: dict[str, dict] = {}
    for item in selected:
        slot = _slot_for(item)
        if slot not in slot_map:
            slot_map[slot] = item

    # Fetch garment images, remove bg if needed, composite
    garments: list[tuple[str, bytes]] = []
    for slot in _RENDER_ORDER:
        item = slot_map.get(slot)
        if not item:
            continue
        try:
            img_bytes = _fetch_image_bytes(item["image"])
            # If it's not already a transparent PNG (data URI was stripped earlier),
            # remove background so the composite looks clean
            if not item["image"].endswith(".png"):
                img_bytes = _remove_bg(img_bytes)
        except Exception:
            continue
        garments.append((slot, img_bytes))

    composite_bytes = _composite(body_bytes, garments)
    composite_b64 = base64.b64encode(composite_bytes).decode()

    return {
        "success": True,
        "compositeBase64": composite_b64,
        "mimeType": "image/jpeg",
    }


@router.post("/recommend")
async def recommend_tryon(
    body_photo: UploadFile = File(...),
    occasion: str = Form(default="Casual"),
    user_id: str = Depends(get_user_id),
):
    """
    Generate outfit recommendations and composite each onto the body photo.
    Returns up to 3 outfits, each with a composited JPEG.
    """
    import random

    body_bytes = await body_photo.read()
    all_items = get_wardrobe_items(user_id)

    if len(all_items) < 2:
        return {"success": False, "outfits": [], "message": "Add at least 2 wardrobe items first."}

    outfit_groups = _build_outfits(all_items, occasion, max_outfits=3)

    names = random.sample(_OUTFIT_NAMES, min(len(_OUTFIT_NAMES), len(outfit_groups)))

    result_outfits = []
    for idx, pieces in enumerate(outfit_groups):
        slot_map: dict[str, dict] = {}
        for item in pieces:
            slot = _slot_for(item)
            if slot not in slot_map:
                slot_map[slot] = item

        garments: list[tuple[str, bytes]] = []
        for slot in _RENDER_ORDER:
            item = slot_map.get(slot)
            if not item:
                continue
            try:
                img_bytes = _fetch_image_bytes(item["image"])
                if not item["image"].endswith(".png"):
                    img_bytes = _remove_bg(img_bytes)
            except Exception:
                continue
            garments.append((slot, img_bytes))

        composite_bytes = _composite(body_bytes, garments)
        composite_b64 = base64.b64encode(composite_bytes).decode()

        result_outfits.append({
            "id": str(idx + 1),
            "name": names[idx] if idx < len(names) else f"Look {idx + 1}",
            "occasion": occasion,
            "itemIds": [p["id"] for p in pieces],
            "pieces": [{"id": p["id"], "name": p["name"], "image": p["image"]} for p in pieces],
            "compositeBase64": composite_b64,
            "mimeType": "image/jpeg",
        })

    return {"success": True, "outfits": result_outfits}
