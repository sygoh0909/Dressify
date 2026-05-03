from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from typing import Optional, List
import uuid
from datetime import datetime, timezone

from auth import get_user_id
from db import get_wardrobe_items, save_wardrobe_item, update_wardrobe_item, delete_wardrobe_item

router = APIRouter()


class ClothingItem(BaseModel):
    id: Optional[str] = None
    userId: Optional[str] = None
    name: str
    category: str
    subCategory: Optional[str] = None
    image: str
    colors: Optional[List[str]] = None
    seasons: Optional[List[str]] = None
    occasions: Optional[List[str]] = None
    notes: Optional[str] = None
    createdAt: Optional[str] = None


@router.get("/items")
def list_items(user_id: str = Depends(get_user_id)):
    items = get_wardrobe_items(user_id)
    return {"success": True, "items": items}


@router.post("/items")
def add_item(item: ClothingItem, user_id: str = Depends(get_user_id)):
    item.id = str(uuid.uuid4())
    item.userId = user_id
    item.createdAt = datetime.now(timezone.utc).isoformat()
    saved = save_wardrobe_item(item.model_dump())
    return {"success": True, "item": saved}


@router.put("/items/{item_id}")
def edit_item(item_id: str, item: ClothingItem, user_id: str = Depends(get_user_id)):
    item.id = item_id
    item.userId = user_id
    update_wardrobe_item(item_id, user_id, item.model_dump())
    return {"success": True}


@router.delete("/items/{item_id}")
def remove_item(item_id: str, user_id: str = Depends(get_user_id)):
    delete_wardrobe_item(item_id, user_id)
    return {"success": True}
