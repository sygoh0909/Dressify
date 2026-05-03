from fastapi import APIRouter, Depends
from pydantic import BaseModel
from typing import Optional
import uuid
from datetime import datetime, timezone

from auth import get_user_id
from db import save_calendar_event

router = APIRouter()


class ScheduleRequest(BaseModel):
    date: str
    outfitName: str
    outfitType: str
    notes: Optional[str] = None


@router.post("/schedule")
def schedule(req: ScheduleRequest, user_id: str = Depends(get_user_id)):
    event = {
        "id": str(uuid.uuid4()),
        "userId": user_id,
        "date": req.date,
        "outfitName": req.outfitName,
        "outfitType": req.outfitType,
        "notes": req.notes,
        "createdAt": datetime.now(timezone.utc).isoformat(),
    }
    save_calendar_event(event)
    return {"success": True, "event": event}
