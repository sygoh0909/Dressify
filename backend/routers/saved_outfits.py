"""
Saved outfits router — persists named outfit collections to Supabase.

POST   /saved-outfits         — save a new outfit
GET    /saved-outfits         — list all saved outfits for the user
DELETE /saved-outfits/{id}    — delete one saved outfit
"""

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from typing import Optional, List
import uuid
from datetime import datetime, timezone

from auth import get_user_id
from db import (
    save_outfit, get_saved_outfits, delete_saved_outfit,
    get_favourites, save_favourite, delete_favourite,
)

router = APIRouter()


class SaveOutfitRequest(BaseModel):
    name: str
    itemIds: List[str]
    occasion: Optional[str] = None
    compositeImageUrl: Optional[str] = None


@router.post("")
def create_saved_outfit(req: SaveOutfitRequest, user_id: str = Depends(get_user_id)):
    outfit = {
        "id": str(uuid.uuid4()),
        "userId": user_id,
        "name": req.name,
        "itemIds": req.itemIds,
        "occasion": req.occasion,
        "compositeImageUrl": req.compositeImageUrl,
        "createdAt": datetime.now(timezone.utc).isoformat(),
    }
    saved = save_outfit(outfit)
    return {"success": True, "outfit": saved}


@router.get("")
def list_saved_outfits(user_id: str = Depends(get_user_id)):
    outfits = get_saved_outfits(user_id)
    return {"success": True, "outfits": outfits}


@router.delete("/{outfit_id}")
def remove_saved_outfit(outfit_id: str, user_id: str = Depends(get_user_id)):
    delete_saved_outfit(outfit_id, user_id)
    return {"success": True}


# ── Favourites (liked outfits from recommendations swipe) ─────────────────────

class FavouriteRequest(BaseModel):
    name: str
    itemIds: List[str]
    occasion: Optional[str] = None
    compositeImageUrl: Optional[str] = None


@router.post("/favourites")
def add_favourite(req: FavouriteRequest, user_id: str = Depends(get_user_id)):
    fav = {
        "id": str(uuid.uuid4()),
        "userId": user_id,
        "name": req.name,
        "itemIds": req.itemIds,
        "occasion": req.occasion,
        "compositeImageUrl": req.compositeImageUrl,
        "createdAt": datetime.now(timezone.utc).isoformat(),
    }
    saved = save_favourite(fav)
    return {"success": True, "favourite": saved}


@router.get("/favourites")
def list_favourites(user_id: str = Depends(get_user_id)):
    favs = get_favourites(user_id)
    return {"success": True, "favourites": favs}


@router.delete("/favourites/{fav_id}")
def remove_favourite(fav_id: str, user_id: str = Depends(get_user_id)):
    delete_favourite(fav_id, user_id)
    return {"success": True}
