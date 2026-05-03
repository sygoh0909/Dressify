from fastapi import APIRouter, Depends
from pydantic import BaseModel
from typing import List, Optional

from auth import get_user_id

router = APIRouter()


# ─────────────────────────────────────────────────────────────────────────────
# Models
# ─────────────────────────────────────────────────────────────────────────────

class ClothingItem(BaseModel):
    id: str
    name: str
    category: str
    subCategory: Optional[str] = None
    image: str
    colors: Optional[List[str]] = None
    seasons: Optional[List[str]] = None
    occasions: Optional[List[str]] = None


class UserPreferences(BaseModel):
    styles: List[str] = []
    colors: List[str] = []


class RecommendRequest(BaseModel):
    wardrobeItems: List[ClothingItem]
    preferences: UserPreferences
    occasion: str = "casual"
    weather: str = "mild"


# ─────────────────────────────────────────────────────────────────────────────
# Rule tables
# ─────────────────────────────────────────────────────────────────────────────

# Which wardrobe categories count as each outfit slot
_SLOT_CATS: dict[str, list[str]] = {
    "top":      ["top", "tops", "shirt", "blouse", "t-shirt", "sweater",
                 "hoodie", "cardigan", "tank top", "crop top"],
    "bottom":   ["bottom", "bottoms", "pants", "jeans", "skirt", "shorts",
                 "trousers", "leggings", "joggers"],
    "dress":    ["dress", "dresses", "jumpsuit", "romper"],
    "outerwear":["outerwear", "jacket", "coat", "blazer", "vest", "parka"],
    "shoes":    ["shoes", "sneakers", "heels", "boots", "sandals",
                 "loafers", "flats"],
    "bag":      ["bag", "bags", "handbag", "backpack", "tote",
                 "clutch", "crossbody", "shoulder bag"],
    "acc":      ["accessories", "accessory", "jewelry", "scarf",
                 "hat", "belt", "sunglasses", "watch"],
}

# Season → weather mapping
_WEATHER_SEASONS: dict[str, list[str]] = {
    "hot":   ["Summer"],
    "warm":  ["Summer", "Spring"],
    "mild":  ["Spring", "Autumn"],
    "cool":  ["Autumn"],
    "cold":  ["Winter"],
    "rainy": ["Autumn", "Winter"],
}

# Colour compatibility: complementary / analogous pairs (order doesn't matter)
_COLOR_COMPAT: set[frozenset] = {
    frozenset({"Black",   "White"}),
    frozenset({"Black",   "Red"}),
    frozenset({"Black",   "Pink"}),
    frozenset({"Black",   "Blue"}),
    frozenset({"Black",   "Yellow"}),
    frozenset({"Navy",    "White"}),
    frozenset({"Navy",    "Beige"}),
    frozenset({"Navy",    "Gray"}),
    frozenset({"White",   "Beige"}),
    frozenset({"White",   "Blue"}),
    frozenset({"Gray",    "Pink"}),
    frozenset({"Gray",    "Blue"}),
    frozenset({"Beige",   "Brown"}),
    frozenset({"Beige",   "Green"}),
    frozenset({"Brown",   "Orange"}),
    frozenset({"Pink",    "White"}),
    frozenset({"Pink",    "Gray"}),
    frozenset({"Blue",    "White"}),
    frozenset({"Blue",    "Yellow"}),
    frozenset({"Green",   "Beige"}),
    frozenset({"Lavender","White"}),
    frozenset({"Lavender","Gray"}),
    frozenset({"Teal",    "White"}),
    frozenset({"Teal",    "Beige"}),
}

# Occasion → style names
_OCCASION_NAMES: dict[str, str] = {
    "casual":   "Casual Look",
    "formal":   "Office Chic",
    "party":    "Party Ready",
    "sport":    "Sporty Fit",
    "work":     "Work Look",
    "beach":    "Beach Vibe",
    "travel":   "Travel Style",
    "date":     "Date Night",
}


# ─────────────────────────────────────────────────────────────────────────────
# Helpers
# ─────────────────────────────────────────────────────────────────────────────

def _slot(item: ClothingItem) -> str:
    cat = (item.subCategory or item.category).lower().strip()
    for slot, keywords in _SLOT_CATS.items():
        if any(kw in cat for kw in keywords):
            return slot
    # Fall back to broad category
    broad = item.category.lower().strip()
    for slot, keywords in _SLOT_CATS.items():
        if any(kw in broad for kw in keywords):
            return slot
    return "other"


def _item_score(item: ClothingItem, occasion: str, weather: str,
                pref_colors: list[str]) -> float:
    score = 0.0

    # Occasion match
    if item.occasions:
        occ_lower = [o.lower() for o in item.occasions]
        if occasion.lower() in occ_lower:
            score += 3.0
        elif any(occasion.lower() in o for o in occ_lower):
            score += 1.5

    # Season / weather match
    target_seasons = _WEATHER_SEASONS.get(weather.lower(), ["Spring", "Autumn"])
    if item.seasons:
        matches = sum(1 for s in item.seasons if s in target_seasons)
        score += matches * 2.0

    # User colour preference match
    if item.colors and pref_colors:
        matches = sum(1 for c in item.colors if c in pref_colors)
        score += matches * 1.5

    return score


def _colors_compatible(a: ClothingItem, b: ClothingItem) -> bool:
    """Returns True if the two items have at least one compatible colour pair."""
    ac = set(a.colors or [])
    bc = set(b.colors or [])
    # Same colour is always ok (tonal dressing)
    if ac & bc:
        return True
    for ca in ac:
        for cb in bc:
            if frozenset({ca, cb}) in _COLOR_COMPAT:
                return True
    # If either has no colour info, don't penalise
    if not ac or not bc:
        return True
    return False


# ─────────────────────────────────────────────────────────────────────────────
# Core recommendation engine  (pure Python — no API)
# ─────────────────────────────────────────────────────────────────────────────

def _recommend(req: RecommendRequest) -> list[dict]:
    items = req.wardrobeItems
    occasion = req.occasion
    weather = req.weather
    pref_colors = req.preferences.colors

    # Bucket items by slot
    buckets: dict[str, list[ClothingItem]] = {s: [] for s in _SLOT_CATS}
    buckets["other"] = []
    for item in items:
        buckets.setdefault(_slot(item), []).append(item)

    # Score every item
    def scored(bucket_key: str) -> list[ClothingItem]:
        lst = buckets.get(bucket_key, [])
        return sorted(lst, key=lambda i: _item_score(i, occasion, weather, pref_colors), reverse=True)

    tops       = scored("top")
    bottoms    = scored("bottom")
    dresses    = scored("dress")
    outerwears = scored("outerwear")
    shoes_list = scored("shoes")
    bags       = scored("bag")

    outfits: list[dict] = []
    used_combos: set[frozenset] = set()

    def _add_outfit(pieces: list[ClothingItem], label: str = "") -> bool:
        if not pieces:
            return False
        key = frozenset(p.id for p in pieces)
        if key in used_combos:
            return False
        used_combos.add(key)
        names = [p.name for p in pieces]
        cats  = " · ".join(names)
        idx   = len(outfits) + 1
        occ_name = _OCCASION_NAMES.get(occasion.lower(), occasion.title())
        outfits.append({
            "id": idx,
            "name": f"{occ_name} {idx}" if not label else label,
            "items": [p.id for p in pieces],
            "description": cats,
            "category": occasion.capitalize(),
        })
        return True

    # ── Strategy 1: dress outfits ──────────────────────────────────────────
    for dress in dresses[:3]:
        pieces: list[ClothingItem] = [dress]
        # Add shoes if colour-compatible
        for sh in shoes_list:
            if _colors_compatible(dress, sh):
                pieces.append(sh)
                break
        # Add bag
        for bg in bags:
            if _colors_compatible(dress, bg):
                pieces.append(bg)
                break
        _add_outfit(pieces, f"Dress Look {len(outfits)+1}")
        if len(outfits) >= 3:
            break

    # ── Strategy 2: top + bottom combinations ─────────────────────────────
    for top in tops:
        for bottom in bottoms:
            if len(outfits) >= 5:
                break
            if not _colors_compatible(top, bottom):
                continue
            pieces = [top, bottom]
            for sh in shoes_list:
                if _colors_compatible(top, sh) or _colors_compatible(bottom, sh):
                    pieces.append(sh)
                    break
            for bg in bags:
                if _colors_compatible(top, bg):
                    pieces.append(bg)
                    break
            _add_outfit(pieces)
        if len(outfits) >= 5:
            break

    # ── Strategy 3: add outerwear variant ─────────────────────────────────
    if outerwears and tops and bottoms and len(outfits) < 5:
        ow = outerwears[0]
        top = tops[0]
        bot = bottoms[0] if bottoms else None
        pieces = [ow, top]
        if bot:
            pieces.append(bot)
        if shoes_list:
            pieces.append(shoes_list[0])
        _add_outfit(pieces, f"Layered Look")

    # ── Fallback: if we couldn't build 3, pick single items ───────────────
    if len(outfits) == 0:
        all_items = sorted(items, key=lambda i: _item_score(i, occasion, weather, pref_colors), reverse=True)
        for item in all_items[:3]:
            _add_outfit([item], item.name)

    return outfits[:5]


# ─────────────────────────────────────────────────────────────────────────────
# Endpoint
# ─────────────────────────────────────────────────────────────────────────────

@router.post("/recommend")
def recommend(req: RecommendRequest, user_id: str = Depends(get_user_id)):
    outfits = _recommend(req)
    return {"success": True, "outfits": outfits}
