"""
Virtual try-on router — stubs only.
Mix & Match is now handled client-side (flat-lay canvas).
Outfit recommendations are also client-side.
These endpoints are kept for future use.
"""

from fastapi import APIRouter, Depends, UploadFile, File, Form
from auth import get_user_id

router = APIRouter()


@router.post("/mix-and-match")
async def mix_and_match(
    body_photo: UploadFile = File(...),
    item_ids: str = Form(...),
    user_id: str = Depends(get_user_id),
):
    return {"success": False, "message": "Try-on is handled client-side."}


@router.post("/recommend")
async def recommend_tryon(
    body_photo: UploadFile = File(...),
    occasion: str = Form(default="Casual"),
    user_id: str = Depends(get_user_id),
):
    return {"success": False, "message": "Recommendations are handled client-side."}
