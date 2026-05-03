from fastapi import APIRouter, Depends
from pydantic import BaseModel
from typing import List

from auth import get_user_id
from db import save_user_preferences, get_profile_stats

router = APIRouter()


class PreferencesRequest(BaseModel):
    styles: List[str]
    colors: List[str]


@router.post("/preferences")
def save_prefs(req: PreferencesRequest, user_id: str = Depends(get_user_id)):
    save_user_preferences(user_id, req.model_dump())
    return {"success": True}


@router.get("/profile-stats")
def profile_stats(user_id: str = Depends(get_user_id)):
    stats = get_profile_stats(user_id)
    return {"success": True, **stats}
