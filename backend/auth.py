from fastapi import Header, HTTPException
from typing import Optional


def get_user_id(x_user_id: Optional[str] = Header(default="anonymous")) -> str:
    return x_user_id or "anonymous"
