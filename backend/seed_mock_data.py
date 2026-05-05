"""
Seed mock wardrobe items, saved outfits, and calendar events for a test user.

Usage:
  python backend/seed_mock_data.py <user_id>

  Get your user ID from Supabase → Authentication → Users, or from the app
  console: supabase.auth.getSession() → session.user.id

Requires backend/.env with SUPABASE_URL and SUPABASE_KEY (service role key).
"""
import sys
import uuid
from datetime import datetime, timezone, timedelta
from dotenv import load_dotenv
import os

load_dotenv(os.path.join(os.path.dirname(__file__), ".env"))

from supabase import create_client

url = os.environ["SUPABASE_URL"]
key = os.environ["SUPABASE_KEY"]
db  = create_client(url, key)

def uid() -> str:
    return str(uuid.uuid4())

def now_iso(offset_days: int = 0) -> str:
    return (datetime.now(timezone.utc) + timedelta(days=offset_days)).isoformat()

def seed(user_id: str):
    print(f"Seeding mock data for user: {user_id}")

    # ── Wardrobe items ─────────────────────────────────────────────
    items = [
        # Tops
        {"id": uid(), "userId": user_id, "name": "White Linen Blouse",  "category": "Tops",        "subCategory": "Blouse",    "image": "https://images.unsplash.com/photo-1618354691373-d851c5c3a990?w=400", "colors": ["White"],          "occasions": ["Casual", "Work/Office"], "createdAt": now_iso(-30)},
        {"id": uid(), "userId": user_id, "name": "Cozy Knit Sweater",   "category": "Tops",        "subCategory": "Sweater",   "image": "https://images.unsplash.com/photo-1576566588028-4147f3842f27?w=400", "colors": ["Beige"],           "occasions": ["Casual", "Weekend"],     "createdAt": now_iso(-28)},
        {"id": uid(), "userId": user_id, "name": "Leather Jacket",      "category": "Outerwear",   "subCategory": "Jacket",    "image": "https://images.unsplash.com/photo-1551028719-00167b16eac5?w=400", "colors": ["Black"],           "occasions": ["Casual", "Evening Out"], "createdAt": now_iso(-25)},
        {"id": uid(), "userId": user_id, "name": "Floral Crop Top",     "category": "Tops",        "subCategory": "T-Shirt",   "image": "https://images.unsplash.com/photo-1594938298603-c8148c4dae35?w=400", "colors": ["Pink", "White"],  "occasions": ["Casual", "Brunch"],      "createdAt": now_iso(-22)},
        {"id": uid(), "userId": user_id, "name": "Classic Blazer",      "category": "Outerwear",   "subCategory": "Blazer",    "image": "https://images.unsplash.com/photo-1591085686350-798c0f9faa7f?w=400", "colors": ["Beige"],           "occasions": ["Work/Office", "Formal"], "createdAt": now_iso(-20)},
        {"id": uid(), "userId": user_id, "name": "Striped Shirt",       "category": "Tops",        "subCategory": "Shirt",     "image": "https://images.unsplash.com/photo-1603252109303-2751441dd157?w=400", "colors": ["White", "Navy"],  "occasions": ["Casual", "Weekend"],     "createdAt": now_iso(-18)},
        # Bottoms
        {"id": uid(), "userId": user_id, "name": "Blue Denim Jeans",    "category": "Bottoms",     "subCategory": "Jeans",     "image": "https://images.unsplash.com/photo-1542272604-787c3835535d?w=400", "colors": ["Blue"],            "occasions": ["Casual", "Weekend"],     "createdAt": now_iso(-17)},
        {"id": uid(), "userId": user_id, "name": "Flowy Mini Skirt",    "category": "Bottoms",     "subCategory": "Skirt",     "image": "https://images.unsplash.com/photo-1583496661160-fb5886a0aaaa?w=400", "colors": ["Pink"],            "occasions": ["Party", "Brunch"],       "createdAt": now_iso(-15)},
        {"id": uid(), "userId": user_id, "name": "Wide-Leg Trousers",   "category": "Bottoms",     "subCategory": "Trousers",  "image": "https://images.unsplash.com/photo-1624378439575-d8705ad7ae80?w=400", "colors": ["Beige"],           "occasions": ["Work/Office", "Formal"], "createdAt": now_iso(-14)},
        {"id": uid(), "userId": user_id, "name": "Pleated Midi Skirt",  "category": "Bottoms",     "subCategory": "Skirt",     "image": "https://images.unsplash.com/photo-1577900232427-18219b9166a0?w=400", "colors": ["Brown"],           "occasions": ["Casual", "Date Night"],  "createdAt": now_iso(-12)},
        {"id": uid(), "userId": user_id, "name": "Cargo Pants",         "category": "Bottoms",     "subCategory": "Trousers",  "image": "https://images.unsplash.com/photo-1473966968600-fa801b869a1a?w=400", "colors": ["Green"],           "occasions": ["Casual", "Outdoor"],     "createdAt": now_iso(-10)},
        # Dresses
        {"id": uid(), "userId": user_id, "name": "Floral Sundress",     "category": "Dresses",     "subCategory": "Casual",    "image": "https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?w=400", "colors": ["Pink", "White"],  "occasions": ["Casual", "Beach/Pool"],  "createdAt": now_iso(-9)},
        {"id": uid(), "userId": user_id, "name": "Little Black Dress",  "category": "Dresses",     "subCategory": "Cocktail",  "image": "https://images.unsplash.com/photo-1595777457583-95e059d581b8?w=400", "colors": ["Black"],           "occasions": ["Date Night", "Party"],   "createdAt": now_iso(-8)},
        {"id": uid(), "userId": user_id, "name": "Wrap Maxi Dress",     "category": "Dresses",     "subCategory": "Maxi",      "image": "https://images.unsplash.com/photo-1496747611176-843222e1e57c?w=400", "colors": ["Purple", "White"],"occasions": ["Casual", "Travel"],      "createdAt": now_iso(-7)},
        {"id": uid(), "userId": user_id, "name": "Slip Dress",          "category": "Dresses",     "subCategory": "Evening",   "image": "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=400", "colors": ["Beige"],           "occasions": ["Evening Out", "Party"],  "createdAt": now_iso(-6)},
        # Shoes
        {"id": uid(), "userId": user_id, "name": "White Sneakers",      "category": "Shoes",       "subCategory": "Sneakers",  "image": "https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=400", "colors": ["White"],           "occasions": ["Casual", "Workout"],     "createdAt": now_iso(-5)},
        {"id": uid(), "userId": user_id, "name": "Strappy Heels",       "category": "Shoes",       "subCategory": "Heels",     "image": "https://images.unsplash.com/photo-1543163521-1bf539c55dd2?w=400", "colors": ["Beige"],           "occasions": ["Party", "Date Night"],   "createdAt": now_iso(-5)},
        {"id": uid(), "userId": user_id, "name": "Ankle Boots",         "category": "Shoes",       "subCategory": "Boots",     "image": "https://images.unsplash.com/photo-1512374382149-233c42b6a83b?w=400", "colors": ["Brown"],           "occasions": ["Casual", "Weekend"],     "createdAt": now_iso(-4)},
        {"id": uid(), "userId": user_id, "name": "Loafers",             "category": "Shoes",       "subCategory": "Loafers",   "image": "https://images.unsplash.com/photo-1533867617858-e7b97e060509?w=400", "colors": ["Brown"],           "occasions": ["Work/Office", "Casual"], "createdAt": now_iso(-3)},
        # Bags
        {"id": uid(), "userId": user_id, "name": "Pink Mini Bag",       "category": "Bags",        "subCategory": "Handbag",   "image": "https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=400", "colors": ["Pink"],            "occasions": ["Party", "Date Night"],   "createdAt": now_iso(-3)},
        {"id": uid(), "userId": user_id, "name": "Leather Tote",        "category": "Bags",        "subCategory": "Tote",      "image": "https://images.unsplash.com/photo-1584917865442-de89df76afd3?w=400", "colors": ["Brown", "Beige"], "occasions": ["Work/Office", "Travel"], "createdAt": now_iso(-2)},
        {"id": uid(), "userId": user_id, "name": "Crossbody Bag",       "category": "Bags",        "subCategory": "Crossbody", "image": "https://images.unsplash.com/photo-1566150905458-1bf1fc113f0d?w=400", "colors": ["Black"],           "occasions": ["Casual", "Travel"],      "createdAt": now_iso(-2)},
        # Accessories
        {"id": uid(), "userId": user_id, "name": "Pearl Necklace",      "category": "Accessories", "subCategory": "Jewelry",   "image": "https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=400", "colors": ["White", "Beige"], "occasions": ["Formal", "Date Night"],  "createdAt": now_iso(-1)},
        {"id": uid(), "userId": user_id, "name": "Silk Scarf",          "category": "Accessories", "subCategory": "Scarf",     "image": "https://images.unsplash.com/photo-1601924994987-69e26d50dc26?w=400", "colors": ["Purple", "Pink"], "occasions": ["Casual", "Travel"],      "createdAt": now_iso(-1)},
        {"id": uid(), "userId": user_id, "name": "Sunglasses",          "category": "Accessories", "subCategory": "Sunglasses","image": "https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=400", "colors": ["Black"],           "occasions": ["Casual", "Beach/Pool"],  "createdAt": now_iso(0)},
    ]

    res = db.table("wardrobe_items").insert(items).execute()
    print(f"  OK Inserted {len(res.data)} wardrobe items")

    # Keep item IDs by name for outfits
    id_map = {it["name"]: it["id"] for it in items}

    # ── Saved outfits ──────────────────────────────────────────────
    outfits = [
        {"id": uid(), "userId": user_id, "name": "Cool & Casual",    "itemIds": [id_map["White Linen Blouse"], id_map["Blue Denim Jeans"], id_map["White Sneakers"]],                                    "occasion": "Casual",     "createdAt": now_iso(-10)},
        {"id": uid(), "userId": user_id, "name": "Party Ready",       "itemIds": [id_map["Floral Crop Top"], id_map["Flowy Mini Skirt"], id_map["Strappy Heels"], id_map["Pink Mini Bag"]],              "occasion": "Party",      "createdAt": now_iso(-8)},
        {"id": uid(), "userId": user_id, "name": "Office Chic",       "itemIds": [id_map["Classic Blazer"], id_map["Wide-Leg Trousers"], id_map["Loafers"], id_map["Leather Tote"]],                    "occasion": "Formal",     "createdAt": now_iso(-6)},
        {"id": uid(), "userId": user_id, "name": "Date Night",        "itemIds": [id_map["Little Black Dress"], id_map["Strappy Heels"], id_map["Crossbody Bag"], id_map["Pearl Necklace"]],             "occasion": "Date Night", "createdAt": now_iso(-4)},
        {"id": uid(), "userId": user_id, "name": "Cozy Weekend",      "itemIds": [id_map["Cozy Knit Sweater"], id_map["Pleated Midi Skirt"], id_map["Ankle Boots"]],                                    "occasion": "Casual",     "createdAt": now_iso(-2)},
    ]

    res2 = db.table("saved_outfits").insert(outfits).execute()
    print(f"  OK Inserted {len(res2.data)} saved outfits")

    # ── Calendar events ────────────────────────────────────────────
    events = [
        {"id": uid(), "userId": user_id, "date": (datetime.now(timezone.utc) + timedelta(days=1)).strftime("%Y-%m-%d"),  "outfitName": "Office Chic",  "outfitType": "Formal",     "notes": "Board meeting",    "createdAt": now_iso(0)},
        {"id": uid(), "userId": user_id, "date": (datetime.now(timezone.utc) + timedelta(days=3)).strftime("%Y-%m-%d"),  "outfitName": "Party Ready",  "outfitType": "Party",      "notes": "Birthday dinner",  "createdAt": now_iso(0)},
        {"id": uid(), "userId": user_id, "date": (datetime.now(timezone.utc) + timedelta(days=5)).strftime("%Y-%m-%d"),  "outfitName": "Cool & Casual","outfitType": "Casual",     "notes": "Weekend brunch",   "createdAt": now_iso(0)},
        {"id": uid(), "userId": user_id, "date": (datetime.now(timezone.utc) + timedelta(days=7)).strftime("%Y-%m-%d"),  "outfitName": "Date Night",   "outfitType": "Date Night", "notes": "Anniversary",      "createdAt": now_iso(0)},
    ]

    res3 = db.table("calendar_events").insert(events).execute()
    print(f"  OK Inserted {len(res3.data)} calendar events")

    print("\nDone! Restart the app and refresh to see the mock data.")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        print("Usage: python backend/seed_mock_data.py <user_id>")
        sys.exit(1)
    seed(sys.argv[1])
