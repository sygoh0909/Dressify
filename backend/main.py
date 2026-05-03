from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import os
from dotenv import load_dotenv

load_dotenv()

from routers import wardrobe, outfits, scan, calendar, preferences, tryon, saved_outfits

app = FastAPI(title="Dressify API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(wardrobe.router,       prefix="/wardrobe")
app.include_router(outfits.router,        prefix="/outfits")
app.include_router(scan.router,           prefix="/scan")
app.include_router(calendar.router,       prefix="/calendar")
app.include_router(preferences.router,    prefix="/user")
app.include_router(tryon.router,          prefix="/tryon")
app.include_router(saved_outfits.router,  prefix="/saved-outfits")


@app.get("/health")
def health():
    return {"status": "ok"}
