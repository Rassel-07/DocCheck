import os
import re
from pathlib import Path
from fastapi import HTTPException
from app.config import MAX_FILE_SIZE_BYTES

ALLOWED_EXTENSIONS = {".pdf", ".jpg", ".jpeg", ".png"}

def validate_file_size(file_bytes: bytes):
    if len(file_bytes) > MAX_FILE_SIZE_BYTES:
        raise HTTPException(
            status_code=413,
            detail=f"File size ({len(file_bytes)} bytes) exceeds the maximum allowed limit of 10MB."
        )

def validate_magic_bytes(file_bytes: bytes) -> str:
    if len(file_bytes) < 4:
        raise HTTPException(
            status_code=400,
            detail="Invalid file content: file is too small or corrupt."
        )
        
    if file_bytes.startswith(b"%PDF"):
        return "application/pdf"
    elif file_bytes.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    elif file_bytes.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    else:
        raise HTTPException(
            status_code=400,
            detail="File content header validation failed. Only genuine PDF, PNG, and JPEG files are allowed."
        )

def sanitize_filename(filename: str) -> str:
    if not filename:
        raise HTTPException(status_code=400, detail="Filename cannot be empty.")
        
    # Strip path components to prevent path traversal
    clean_name = os.path.basename(filename)
    clean_name = clean_name.replace("..", "").replace("/", "").replace("\\", "")
    clean_name = re.sub(r"[^\w\.-]", "_", clean_name)
    
    ext = Path(clean_name).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"File extension '{ext}' is not allowed. Whitelisted extensions: .pdf, .jpg, .jpeg, .png"
        )
        
    return clean_name
