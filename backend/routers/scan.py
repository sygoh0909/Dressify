from fastapi import APIRouter, Depends
from pydantic import BaseModel
from typing import Optional, List
import os
import json
import base64
import httpx

from auth import get_user_id

router = APIRouter()


class AnalyzeRequest(BaseModel):
    imageUrl: Optional[str] = None
    imageBase64: Optional[str] = None


def _analyze_with_claude(req: AnalyzeRequest) -> dict:
    import anthropic

    client = anthropic.Anthropic(api_key=os.environ["ANTHROPIC_API_KEY"])

    if req.imageBase64:
        image_source = {
            "type": "base64",
            "media_type": "image/jpeg",
            "data": req.imageBase64,
        }
    elif req.imageUrl:
        image_source = {"type": "url", "url": req.imageUrl}
    else:
        return {}

    prompt = (
        "Analyze this clothing item image and return ONLY a JSON object with these keys: "
        "name (string), category (string, e.g. Top/Bottom/Dress/Outerwear/Shoes/Accessory), "
        "subCategory (string), colors (array of color strings), "
        "seasons (array from: Spring/Summer/Fall/Winter), "
        "occasions (array from: Casual/Formal/Sport/Party/Work), "
        "notes (string, brief style description)."
    )

    message = client.messages.create(
        model="claude-sonnet-4-6",
        max_tokens=512,
        messages=[
            {
                "role": "user",
                "content": [
                    {"type": "image", "source": image_source},
                    {"type": "text", "text": prompt},
                ],
            }
        ],
    )
    text = message.content[0].text.strip()
    start = text.find("{")
    end = text.rfind("}") + 1
    return json.loads(text[start:end])


@router.post("/analyze")
def analyze(req: AnalyzeRequest, user_id: str = Depends(get_user_id)):
    if not req.imageUrl and not req.imageBase64:
        return {"success": False, "item": {}}

    if os.environ.get("ANTHROPIC_API_KEY"):
        item = _analyze_with_claude(req)
    else:
        item = {
            "name": "Clothing Item",
            "category": "Top",
            "subCategory": "",
            "colors": [],
            "seasons": [],
            "occasions": ["Casual"],
            "notes": "Add ANTHROPIC_API_KEY to enable AI analysis.",
        }

    return {"success": True, "item": item}
