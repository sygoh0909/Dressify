from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from typing import Optional, List
import uuid
from datetime import datetime, timezone

from auth import get_user_id
from db import upsert_calendar_event, get_calendar_events, delete_calendar_event, count_calendar_events_for_date, get_calendar_events_for_date

router = APIRouter()

MAX_OUTFITS_PER_DAY = 2


class ScheduleRequest(BaseModel):
    date: str
    outfitName: str
    outfitType: str
    itemIds: Optional[List[str]] = None
    notes: Optional[str] = None


@router.post("/schedule")
def schedule(req: ScheduleRequest, user_id: str = Depends(get_user_id)):
    existing = get_calendar_events_for_date(user_id, req.date)
    if len(existing) >= MAX_OUTFITS_PER_DAY:
        raise HTTPException(status_code=400, detail="Maximum 2 outfits per day reached")

    incoming_sorted = sorted(req.itemIds or [])
    for ev in existing:
        if sorted(ev.get("itemIds") or []) == incoming_sorted:
            raise HTTPException(status_code=409, detail="This outfit is already scheduled for this date")

    event = {
        "id": str(uuid.uuid4()),
        "userId": user_id,
        "date": req.date,
        "outfitName": req.outfitName,
        "outfitType": req.outfitType,
        "itemIds": req.itemIds or [],
        "notes": req.notes,
        "createdAt": datetime.now(timezone.utc).isoformat(),
    }
    saved = upsert_calendar_event(event)
    return {"success": True, "event": saved}


@router.get("")
def list_events(user_id: str = Depends(get_user_id)):
    events = get_calendar_events(user_id)
    return {"success": True, "events": events}


@router.delete("/{event_id}")
def remove_event(event_id: str, user_id: str = Depends(get_user_id)):
    delete_calendar_event(event_id, user_id)
    return {"success": True}
