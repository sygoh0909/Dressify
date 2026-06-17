"""
Database layer — backed by Supabase.

Set these environment variables (copy .env.example → .env):
  SUPABASE_URL   = https://<project>.supabase.co
  SUPABASE_KEY   = <service_role or anon key>

Run backend/schema.sql in the Supabase SQL editor to create the tables.
"""
import os
from functools import wraps
from supabase import create_client, Client

_URL: str = ""
_KEY: str = ""
_client: Client | None = None


def _db() -> Client:
    global _URL, _KEY, _client
    if _client is not None:
        return _client
    _URL = os.environ.get("SUPABASE_URL", "")
    _KEY = os.environ.get("SUPABASE_KEY", "")
    if not _URL or not _KEY:
        raise RuntimeError("SUPABASE_URL and SUPABASE_KEY must be set")
    _client = create_client(_URL, _KEY)
    return _client


def _reset_client() -> None:
    global _client
    _client = None


def with_retry(fn):
    """Retry once on connection errors (stale HTTP/2 pool)."""
    @wraps(fn)
    def wrapper(*args, **kwargs):
        try:
            return fn(*args, **kwargs)
        except Exception as exc:
            msg = str(exc).lower()
            if "disconnect" in msg or "remoteprotocol" in msg or "connection" in msg:
                _reset_client()
                return fn(*args, **kwargs)
            raise
    return wrapper


# ── Wardrobe ──────────────────────────────────────────────────────────────────

@with_retry
def get_wardrobe_items(user_id: str) -> list[dict]:
    res = _db().table("wardrobe_items").select("*").eq("userId", user_id).execute()
    return res.data or []


@with_retry
def save_wardrobe_item(item: dict) -> dict:
    res = _db().table("wardrobe_items").insert(item).execute()
    return res.data[0] if res.data else item


@with_retry
def update_wardrobe_item(item_id: str, user_id: str, item: dict) -> None:
    _db().table("wardrobe_items").update(item).eq("id", item_id).eq("userId", user_id).execute()


@with_retry
def delete_wardrobe_item(item_id: str, user_id: str) -> None:
    _db().table("wardrobe_items").delete().eq("id", item_id).eq("userId", user_id).execute()


# ── Saved outfits ─────────────────────────────────────────────────────────────

@with_retry
def save_outfit(outfit: dict) -> dict:
    res = _db().table("saved_outfits").insert(outfit).execute()
    return res.data[0] if res.data else outfit


@with_retry
def get_saved_outfits(user_id: str) -> list[dict]:
    res = (
        _db().table("saved_outfits")
        .select("*")
        .eq("userId", user_id)
        .order("createdAt", desc=True)
        .execute()
    )
    return res.data or []


@with_retry
def delete_saved_outfit(outfit_id: str, user_id: str) -> None:
    _db().table("saved_outfits").delete().eq("id", outfit_id).eq("userId", user_id).execute()


# ── Favourites (liked from recommendations) ───────────────────────────────────

@with_retry
def save_favourite(fav: dict) -> dict:
    res = _db().table("favourite_outfits").insert(fav).execute()
    return res.data[0] if res.data else fav


@with_retry
def get_favourites(user_id: str) -> list[dict]:
    res = (
        _db().table("favourite_outfits")
        .select("*")
        .eq("userId", user_id)
        .order("createdAt", desc=True)
        .execute()
    )
    return res.data or []


@with_retry
def delete_favourite(fav_id: str, user_id: str) -> None:
    _db().table("favourite_outfits").delete().eq("id", fav_id).eq("userId", user_id).execute()


# ── Calendar ──────────────────────────────────────────────────────────────────

@with_retry
def save_calendar_event(event: dict) -> dict:
    res = _db().table("calendar_events").insert(event).execute()
    return res.data[0] if res.data else event


@with_retry
def get_calendar_events(user_id: str) -> list[dict]:
    res = (
        _db().table("calendar_events")
        .select("*")
        .eq("userId", user_id)
        .order("date", desc=False)
        .execute()
    )
    return res.data or []


@with_retry
def delete_calendar_event(event_id: str, user_id: str) -> None:
    _db().table("calendar_events").delete().eq("id", event_id).eq("userId", user_id).execute()


@with_retry
def count_calendar_events_for_date(user_id: str, date: str) -> int:
    res = (
        _db().table("calendar_events")
        .select("id", count="exact")
        .eq("userId", user_id)
        .eq("date", date)
        .execute()
    )
    return res.count if res.count is not None else len(res.data or [])


@with_retry
def get_calendar_events_for_date(user_id: str, date: str) -> list[dict]:
    res = (
        _db().table("calendar_events")
        .select("*")
        .eq("userId", user_id)
        .eq("date", date)
        .execute()
    )
    return res.data or []


@with_retry
def upsert_calendar_event(event: dict) -> dict:
    db = _db()
    try:
        res = db.table("calendar_events").insert(event).execute()
    except Exception:
        row = {k: v for k, v in event.items() if k != "itemIds"}
        res = _db().table("calendar_events").insert(row).execute()
    return res.data[0] if res.data else event


# ── Bootstrap (all user data in one call) ─────────────────────────────────────

@with_retry
def get_user_bootstrap(user_id: str) -> dict:
    db = _db()
    items = db.table("wardrobe_items").select("*").eq("userId", user_id).execute()
    outfits = db.table("saved_outfits").select("*").eq("userId", user_id).order("createdAt", desc=True).execute()
    favs = db.table("favourite_outfits").select("*").eq("userId", user_id).order("createdAt", desc=True).execute()
    return {
        "items": items.data or [],
        "savedOutfits": outfits.data or [],
        "favourites": favs.data or [],
    }


# ── Preferences ───────────────────────────────────────────────────────────────

@with_retry
def save_user_preferences(user_id: str, prefs: dict) -> None:
    _db().table("user_preferences").upsert({"userId": user_id, **prefs}).execute()


@with_retry
def get_user_preferences(user_id: str) -> dict:
    res = _db().table("user_preferences").select("*").eq("userId", user_id).limit(1).execute()
    if res.data:
        row = res.data[0]
        return {"styles": row.get("styles", []), "colors": row.get("colors", [])}
    return {"styles": [], "colors": []}


# ── Auth helpers ──────────────────────────────────────────────────────────────

def check_email_exists(email: str) -> bool:
    db = _db()
    users = db.auth.admin.list_users()
    target = email.strip().lower()
    return any(u.email == target for u in users)


# ── Profile stats ─────────────────────────────────────────────────────────────

def get_profile_stats(user_id: str) -> dict:
    wardrobe_count = len(get_wardrobe_items(user_id))
    saved_count    = len(get_saved_outfits(user_id))
    fav_count      = len(get_favourites(user_id))
    return {
        "wardrobeItems": wardrobe_count,
        "savedOutfits":  saved_count,
        "favourites":    fav_count,
    }
