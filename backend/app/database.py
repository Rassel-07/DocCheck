import sqlite3
import json
from datetime import datetime
from typing import Optional, List, Dict, Any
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
            owner_id TEXT DEFAULT 'default_user',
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
    if "owner_id" not in columns:
        cursor.execute("ALTER TABLE extractions ADD COLUMN owner_id TEXT DEFAULT 'default_user'")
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

# Ensure schema is up to date
init_db()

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

def _fetch_extraction_row(cursor, extraction_id: int, owner_id: Optional[str] = None):
    query = """
        SELECT id, filename, file_path, owner_id, extracted_data, guardrail_flags,
               status, confirmed_data, confirmed_at, created_at
        FROM extractions
        WHERE id = ?
    """
    params = [extraction_id]
    if owner_id:
        query += " AND (owner_id = ? OR owner_id IS NULL OR owner_id = 'default_user')"
        params.append(owner_id)
    cursor.execute(query, tuple(params))
    return cursor.fetchone()

def save_extraction(
    filename: str,
    file_path: str,
    extracted_data: dict,
    guardrail_flags: Optional[list] = None,
    owner_id: str = "default_user"
) -> dict:
    if guardrail_flags is None:
        guardrail_flags = []
        
    status_val = compute_initial_status(extracted_data, guardrail_flags)
    
    conn = get_db_connection()
    cursor = conn.cursor()
    json_data_str = json.dumps(extracted_data)
    json_flags_str = json.dumps(guardrail_flags)
    
    cursor.execute(
        """INSERT INTO extractions (filename, file_path, owner_id, extracted_data, guardrail_flags, status)
           VALUES (?, ?, ?, ?, ?, ?)""",
        (filename, file_path, owner_id, json_data_str, json_flags_str, status_val)
    )
    conn.commit()
    new_id = cursor.lastrowid
    
    row = _fetch_extraction_row(cursor, new_id, owner_id)
    conn.close()
    
    return format_row(row)

def confirm_extraction(extraction_id: int, confirmed_data: dict, owner_id: Optional[str] = None) -> Optional[dict]:
    conn = get_db_connection()
    cursor = conn.cursor()
    
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    json_confirmed_str = json.dumps(confirmed_data)
    
    update_sql = "UPDATE extractions SET status = 'confirmed', confirmed_data = ?, confirmed_at = ? WHERE id = ?"
    params = [json_confirmed_str, now_str, extraction_id]
    if owner_id:
        update_sql += " AND (owner_id = ? OR owner_id IS NULL OR owner_id = 'default_user')"
        params.append(owner_id)
        
    cursor.execute(update_sql, tuple(params))
    conn.commit()
    
    row = _fetch_extraction_row(cursor, extraction_id, owner_id)
    conn.close()
    
    if not row:
        return None
    return format_row(row)

def get_extraction_by_id(extraction_id: int, owner_id: Optional[str] = None) -> Optional[dict]:
    conn = get_db_connection()
    cursor = conn.cursor()
    row = _fetch_extraction_row(cursor, extraction_id, owner_id)
    conn.close()
    if not row:
        return None
    return format_row(row)

def get_all_extractions(owner_id: Optional[str] = None) -> List[dict]:
    conn = get_db_connection()
    cursor = conn.cursor()
    if owner_id:
        cursor.execute(
            """SELECT id, filename, file_path, owner_id, extracted_data, guardrail_flags,
                      status, confirmed_data, confirmed_at, created_at
               FROM extractions
               WHERE (owner_id = ? OR owner_id IS NULL OR owner_id = 'default_user')
               ORDER BY id DESC""",
            (owner_id,)
        )
    else:
        cursor.execute(
            """SELECT id, filename, file_path, owner_id, extracted_data, guardrail_flags,
                      status, confirmed_data, confirmed_at, created_at
               FROM extractions
               ORDER BY id DESC"""
        )
    rows = cursor.fetchall()
    conn.close()
    
    return [format_row(r) for r in rows]

def format_row(row) -> dict:
    keys = row.keys() if hasattr(row, "keys") else []
    return {
        "id": row["id"],
        "filename": row["filename"],
        "file_path": row["file_path"],
        "owner_id": row["owner_id"] if "owner_id" in keys else "default_user",
        "extracted_data": json.loads(row["extracted_data"]) if row["extracted_data"] else {},
        "guardrail_flags": json.loads(row["guardrail_flags"]) if row["guardrail_flags"] else [],
        "status": row["status"] or "needs_review",
        "confirmed_data": json.loads(row["confirmed_data"]) if row["confirmed_data"] else None,
        "confirmed_at": row["confirmed_at"],
        "created_at": row["created_at"]
    }

