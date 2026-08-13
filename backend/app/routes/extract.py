import uuid
import logging
from fastapi import APIRouter, UploadFile, File, HTTPException, Depends
from app.config import UPLOADS_DIR
from app.auth import verify_api_key
from app.services.file_validation import sanitize_filename, validate_magic_bytes, validate_file_size
from app.services.gemini_service import extract_document_data
from app.services.guardrails import run_guardrails
from app.database import save_extraction
from app.models import ExtractionRecordResponse

logger = logging.getLogger("docucheck")
router = APIRouter()

@router.post("/extract", response_model=ExtractionRecordResponse, dependencies=[Depends(verify_api_key)])
async def extract_document(file: UploadFile = File(...)):
    if not file:
        raise HTTPException(status_code=400, detail="No file provided")
    
    clean_filename = sanitize_filename(file.filename or "upload.png")
    file_bytes = await file.read()
    
    validate_file_size(file_bytes)
    mime_type = validate_magic_bytes(file_bytes)
    
    unique_filename = f"{uuid.uuid4().hex}_{clean_filename}"
    saved_file_path = UPLOADS_DIR / unique_filename
    
    with open(saved_file_path, "wb") as f:
        f.write(file_bytes)
        
    logger.info(f"Extraction requested - filename: {clean_filename}, bytes: {len(file_bytes)}, mime_type: {mime_type}")
    
    try:
        extracted_data = extract_document_data(file_bytes, mime_type)
        logger.info(f"Gemini extraction succeeded - filename: {clean_filename}")
    except ValueError as ve:
        logger.error(f"Extraction config error - filename: {clean_filename}")
        raise HTTPException(status_code=400, detail=str(ve))
    except Exception:
        logger.error(f"Extraction model error - filename: {clean_filename}")
        raise HTTPException(status_code=500, detail="Failed to extract document data.")
        
    guardrail_flags = run_guardrails(extracted_data)
    
    db_record = save_extraction(
        filename=clean_filename,
        file_path=str(saved_file_path),
        extracted_data=extracted_data,
        guardrail_flags=guardrail_flags
    )
    
    return db_record
