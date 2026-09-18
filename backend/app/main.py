import os
import logging
import mimetypes
from pathlib import Path
from fastapi import FastAPI, HTTPException, Depends, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from app.config import UPLOADS_DIR
from app.auth import verify_api_key, get_current_user_id
from app.database import init_db, get_all_extractions, confirm_extraction, get_extraction_by_id
from app.models import ConfirmPayload, ExtractionRecordResponse
from app.routes import extract

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s"
)
logger = logging.getLogger("docucheck")

app = FastAPI(
    title="DocuCheck API",
    description="Hardened AI Financial Document Extraction & Human-in-the-Loop Verification Backend",
    version="2.0.0"
)

@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.exception(f"Unhandled exception on {request.method} {request.url.path}: {exc}")
    return JSONResponse(
        status_code=500,
        content={"detail": "An internal server error occurred. Please check server logs."}
    )

_default_origins = "http://localhost:5173,http://127.0.0.1:5173"
ALLOWED_ORIGINS = [o.strip() for o in os.getenv("ALLOWED_ORIGINS", _default_origins).split(",")]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)

@app.on_event("startup")
def on_startup():
    init_db()

@app.get("/health")
def health_check():
    return {"status": "ok", "app": "DocuCheck Backend"}

@app.get("/extractions", dependencies=[Depends(verify_api_key)])
def list_extractions(user_id: str = Depends(get_current_user_id)):
    return get_all_extractions(owner_id=user_id)

@app.get("/extractions/{extraction_id}", response_model=ExtractionRecordResponse, dependencies=[Depends(verify_api_key)])
def get_extraction(extraction_id: int, user_id: str = Depends(get_current_user_id)):
    record = get_extraction_by_id(extraction_id, owner_id=user_id)
    if not record:
        raise HTTPException(status_code=404, detail="Extraction record not found.")
    return record

@app.post("/extractions/{extraction_id}/confirm", response_model=ExtractionRecordResponse, dependencies=[Depends(verify_api_key)])
def save_confirmed_extraction(extraction_id: int, payload: ConfirmPayload, user_id: str = Depends(get_current_user_id)):
    confirmed_record = confirm_extraction(extraction_id, payload.model_dump(), owner_id=user_id)
    if not confirmed_record:
        raise HTTPException(status_code=404, detail="Extraction record not found.")
    return confirmed_record

@app.get("/extractions/{extraction_id}/file", dependencies=[Depends(verify_api_key)])
def get_extraction_file(extraction_id: int, user_id: str = Depends(get_current_user_id)):
    record = get_extraction_by_id(extraction_id, owner_id=user_id)
    if not record or not record.get("file_path"):
        raise HTTPException(status_code=404, detail="Document file not found.")
        
    file_path = Path(record["file_path"]).resolve()
    if not file_path.is_relative_to(UPLOADS_DIR.resolve()) or not file_path.exists():
        raise HTTPException(status_code=403, detail="Access denied to requested file path.")
        
    mime_type, _ = mimetypes.guess_type(str(file_path))
    if not mime_type:
        mime_type = "application/octet-stream"
        
    return FileResponse(path=str(file_path), media_type=mime_type)

app.include_router(extract.router)

