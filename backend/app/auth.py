from fastapi import Security, HTTPException, status
from fastapi.security.api_key import APIKeyHeader
from app.config import DOCUCHECK_API_KEY

API_KEY_HEADER = APIKeyHeader(name="X-API-Key", auto_error=False)

def verify_api_key(api_key: str = Security(API_KEY_HEADER)):
    if not api_key or api_key != DOCUCHECK_API_KEY:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Unauthorized: Missing or invalid X-API-Key header."
        )
    return api_key
