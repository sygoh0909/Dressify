from fastapi import APIRouter, Depends
from pydantic import BaseModel
from typing import List, Optional
import os
import json

from auth import get_user_id

router = APIRouter()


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
    styles: List[str]
    colors: List[str]


class RecommendRequest(BaseModel):
    wardrobeItems: List[ClothingItem]
    preferences: UserPreferences
    occasion: str = "casual"
    weather: str = "mild"


def _build_prompt(req: RecommendRequest) -> str:
    items_summary = "\n".join(
        f"- {i.name} ({i.category}{', ' + i.subCategory if i.subCategory else ''})"
        f"{', colors: ' + ', '.join(i.colors) if i.colors else ''}"
        for i in req.wardrobeItems
    )
    return (
        f"You are a fashion stylist. Suggest 3 outfit combinations from the wardrobe below.\n\n"
        f"Wardrobe:\n{items_summary}\n\n"
        f"User style preferences: {', '.join(req.preferences.styles)}\n"
        f"Preferred colors: {', '.join(req.preferences.colors)}\n"
        f"Occasion: {req.occasion}\n"
        f"Weather: {req.weather}\n\n"
        f"Return ONLY a JSON array of 3 objects with keys: "
        f"id (integer), name (string), items (array of item names), "
        f"description (string), category (string)."
    )


def _recommend_with_claude(req: RecommendRequest) -> list:
    try:
        import anthropic
        client = anthropic.Anthropic(api_key=os.environ["ANTHROPIC_API_KEY"])
        message = client.messages.create(
            model="claude-sonnet-4-6",
            max_tokens=1024,
            messages=[{"role": "user", "content": _build_prompt(req)}],
        )
        text = message.content[0].text.strip()
        # Extract JSON array from response
        start = text.find("[")
        end = text.rfind("]") + 1
        return json.loads(text[start:end])
    except Exception:
        return _fallback_recommend(req)


def _fallback_recommend(req: RecommendRequest) -> list:
    tops = [i for i in req.wardrobeItems if i.category.lower() in ("top", "shirt", "blouse", "t-shirt")]
    bottoms = [i for i in req.wardrobeItems if i.category.lower() in ("bottom", "pants", "skirt", "jeans")]
    outfits = []
    for idx, (top, bottom) in enumerate(zip(tops[:3], bottoms[:3]), start=1):
        outfits.append({
            "id": idx,
            "name": f"Outfit {idx}",
            "items": [top.name, bottom.name],
            "description": f"A {req.occasion} look pairing {top.name} with {bottom.name}.",
            "category": req.occasion,
        })
    return outfits or [{"id": 1, "name": "No outfits", "items": [], "description": "Add more items to your wardrobe.", "category": "general"}]


@router.post("/recommend")
def recommend(req: RecommendRequest, user_id: str = Depends(get_user_id)):
    if os.environ.get("ANTHROPIC_API_KEY"):
        outfits = _recommend_with_claude(req)
    else:
        outfits = _fallback_recommend(req)
    return {"success": True, "outfits": outfits}
