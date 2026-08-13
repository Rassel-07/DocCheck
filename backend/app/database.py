import sqlite3
import json
from datetime import datetime
from app.config import DB_PATH

def get_db_connection():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS extractions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            filename TEXT NOT NULL,
            file_path TEXT NOT NULL,
            extracted_data TEXT NOT NULL,
            guardrail_flags TEXT DEFAULT '[]',
            status TEXT DEFAULT 'needs_review',
            confirmed_data TEXT DEFAULT NULL,
            confirmed_at TIMESTAMP DEFAULT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)
    
    # Check for missing columns for migration
    cursor.execute("PRAGMA table_info(extractions)")
    columns = [row["name"] for row in cursor.fetchall()]
    if "guardrail_flags" not in columns:
        cursor.execute("ALTER TABLE extractions ADD COLUMN guardrail_flags TEXT DEFAULT '[]'")
    if "status" not in columns:
        cursor.execute("ALTER TABLE extractions ADD COLUMN status TEXT DEFAULT 'needs_review'")
    if "confirmed_data" not in columns:
        cursor.execute("ALTER TABLE extractions ADD COLUMN confirmed_data TEXT DEFAULT NULL")
    if "confirmed_at" not in columns:
        cursor.execute("ALTER TABLE extractions ADD COLUMN confirmed_at TIMESTAMP DEFAULT NULL")
        
    conn.commit()
    conn.close()

def compute_initial_status(extracted_data: dict, guardrail_flags: list) -> str:
    """
    Status determination:
    - 'needs_review': if any top-level confidence score < 0.75 OR any guardrail_flags exist.
    - 'clean': all top-level confidence scores >= 0.75 AND 0 guardrail_flags.
    """
    if guardrail_flags and len(guardrail_flags) > 0:
        return "needs_review"
        
    confidence = extracted_data.get("confidence", {})
    for score in confidence.values():
        if isinstance(score, (int, float)) and score < 0.75:
            return "needs_review"
            
    return "clean"

def save_extraction(filename: str, file_path: str, extracted_data: dict, guardrail_flags: list = None) -> dict:
    init_db()
    if guardrail_flags is None:
        guardrail_flags = []
        
    status_val = compute_initial_status(extracted_data, guardrail_flags)
    
    conn = get_db_connection()
    cursor = conn.cursor()
    json_data_str = json.dumps(extracted_data)
    json_flags_str = json.dumps(guardrail_flags)
    
    cursor.execute(
        "INSERT INTO extractions (filename, file_path, extracted_data, guardrail_flags, status) VALUES (?, ?, ?, ?, ?)",
        (filename, file_path, json_data_str, json_flags_str, status_val)
    )
    conn.commit()
    new_id = cursor.lastrowid
    
    cursor.execute(
        "SELECT id, filename, file_path, extracted_data, guardrail_flags, status, confirmed_data, confirmed_at, created_at FROM extractions WHERE id = ?",
        (new_id,)
    )
    row = cursor.fetchone()
    conn.close()
    
    return format_row(row)

def confirm_extraction(extraction_id: int, confirmed_data: dict) -> dict:
    init_db()
    conn = get_db_connection()
    cursor = conn.cursor()
    
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    json_confirmed_str = json.dumps(confirmed_data)
    
    cursor.execute(
        "UPDATE extractions SET status = 'confirmed', confirmed_data = ?, confirmed_at = ? WHERE id = ?",
        (json_confirmed_str, now_str, extraction_id)
    )
    conn.commit()
    
    cursor.execute(
        "SELECT id, filename, file_path, extracted_data, guardrail_flags, status, confirmed_data, confirmed_at, created_at FROM extractions WHERE id = ?",
        (extraction_id,)
    )
    row = cursor.fetchone()
    conn.close()
    
    if not row:
        return None
    return format_row(row)

def get_extraction_by_id(extraction_id: int) -> dict:
    init_db()
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute(
        "SELECT id, filename, file_path, extracted_data, guardrail_flags, status, confirmed_data, confirmed_at, created_at FROM extractions WHERE id = ?",
        (extraction_id,)
    )
    row = cursor.fetchone()
    conn.close()
    if not row:
        return None
    return format_row(row)

def get_all_extractions():
    init_db()
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute(
        "SELECT id, filename, file_path, extracted_data, guardrail_flags, status, confirmed_data, confirmed_at, created_at FROM extractions ORDER BY id DESC"
    )
    rows = cursor.fetchall()
    conn.close()
    
    return [format_row(r) for r in rows]

def format_row(row) -> dict:
    return {
        "id": row["id"],
        "filename": row["filename"],
        "file_path": row["file_path"],
        "extracted_data": json.loads(row["extracted_data"]) if row["extracted_data"] else {},
        "guardrail_flags": json.loads(row["guardrail_flags"]) if row["guardrail_flags"] else [],
        "status": row["status"] or "needs_review",
        "confirmed_data": json.loads(row["confirmed_data"]) if row["confirmed_data"] else None,
        "confirmed_at": row["confirmed_at"],
        "created_at": row["created_at"]
    }
