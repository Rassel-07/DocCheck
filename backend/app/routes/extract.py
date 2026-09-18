import uuid
import logging
from fastapi import APIRouter, UploadFile, File, HTTPException, Depends
from app.config import UPLOADS_DIR
from app.auth import verify_api_key, get_current_user_id
from app.services.file_validation import sanitize_filename, validate_magic_bytes, validate_file_size
from app.services.gemini_service import extract_document_data
from app.services.guardrails import run_guardrails
from app.database import save_extraction
from app.models import ExtractionRecordResponse

logger = logging.getLogger("docucheck")
router = APIRouter()

@router.post("/extract", response_model=ExtractionRecordResponse, dependencies=[Depends(verify_api_key)])
async def extract_document(
    file: UploadFile = File(...),
    user_id: str = Depends(get_current_user_id)
):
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
        
    logger.info(f"Extraction requested - user: {user_id}, filename: {clean_filename}, bytes: {len(file_bytes)}, mime_type: {mime_type}")
    
    try:
        extracted_data = extract_document_data(file_bytes, mime_type)
        logger.info(f"Gemini extraction succeeded - user: {user_id}, filename: {clean_filename}")
    except ValueError as ve:
        logger.warning(f"Extraction config error - filename: {clean_filename}: {ve}")
        raise HTTPException(status_code=400, detail=str(ve))
    except Exception as ex:
        logger.exception(f"Extraction model error - filename: {clean_filename}: {ex}")
        raise HTTPException(status_code=500, detail="Failed to extract document data.")
        
    guardrail_flags = run_guardrails(extracted_data)
    
    db_record = save_extraction(
        filename=clean_filename,
        file_path=str(saved_file_path),
        extracted_data=extracted_data,
        guardrail_flags=guardrail_flags,
        owner_id=user_id
    )
    
    return db_record
