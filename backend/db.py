"""
Database layer — backed by Supabase.

Set these environment variables (copy .env.example → .env):
  SUPABASE_URL   = https://<project>.supabase.co
  SUPABASE_KEY   = <service_role or anon key>

Run backend/schema.sql in the Supabase SQL editor to create the tables:
  wardrobe_items, calendar_events, user_preferences
"""
import os
from typing import Any

from supabase import create_client, Client

_client: Client | None = None


def _db() -> Client:
    global _client
    if _client is None:
        url = os.environ.get("SUPABASE_URL", "")
        key = os.environ.get("SUPABASE_KEY", "")
        if not url or not key:
            raise RuntimeError("SUPABASE_URL and SUPABASE_KEY must be set")
        _client = create_client(url, key)
    return _client


# ── Wardrobe ──────────────────────────────────────────────────────────────────

def get_wardrobe_items(user_id: str) -> list[dict]:
    res = _db().table("wardrobe_items").select("*").eq("userId", user_id).execute()
    return res.data or []


def save_wardrobe_item(item: dict) -> dict:
    res = _db().table("wardrobe_items").insert(item).execute()
    return res.data[0] if res.data else item


def update_wardrobe_item(item_id: str, user_id: str, item: dict) -> None:
    _db().table("wardrobe_items").update(item).eq("id", item_id).eq("userId", user_id).execute()


def delete_wardrobe_item(item_id: str, user_id: str) -> None:
    _db().table("wardrobe_items").delete().eq("id", item_id).eq("userId", user_id).execute()


# ── Calendar ──────────────────────────────────────────────────────────────────

def save_calendar_event(event: dict) -> dict:
    res = _db().table("calendar_events").insert(event).execute()
    return res.data[0] if res.data else event


# ── Preferences ───────────────────────────────────────────────────────────────

def save_user_preferences(user_id: str, prefs: dict) -> None:
    _db().table("user_preferences").upsert({"userId": user_id, **prefs}).execute()
