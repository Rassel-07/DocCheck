import re
from typing import Optional
from fastapi import Security, Header, HTTPException, status
from fastapi.security.api_key import APIKeyHeader
from app.config import DOCUCHECK_API_KEY

API_KEY_HEADER = APIKeyHeader(name="X-API-Key", auto_error=False)

def verify_api_key(api_key: str = Security(API_KEY_HEADER)):
    if not DOCUCHECK_API_KEY or not api_key or api_key != DOCUCHECK_API_KEY:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Unauthorized: Missing or invalid X-API-Key header."
        )
    return api_key

def get_current_user_id(x_user_id: Optional[str] = Header(None, alias="X-User-Id")) -> str:
    """
    Extracts and sanitizes the user identity from X-User-Id header.
    Defaults to 'default_user' for unsegmented sessions.
    """
    if x_user_id and x_user_id.strip():
        sanitized = re.sub(r"[^\w\-]", "", x_user_id.strip())[:64]
        if sanitized:
            return sanitized
    return "default_user"
