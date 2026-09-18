import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent

def load_dotenv():
    env_paths = [BASE_DIR / ".env", BASE_DIR.parent / ".env"]
    for path in env_paths:
        if path.exists():
            with open(path, "r") as f:
                for line in f:
                    line = line.strip()
                    if line and not line.startswith("#") and "=" in line:
                        k, v = line.split("=", 1)
                        k = k.strip()
                        v = v.strip().strip("'\"")
                        if k and k not in os.environ:
                            os.environ[k] = v

load_dotenv()

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
DOCUCHECK_API_KEY = os.getenv("DOCUCHECK_API_KEY", "")
if not DOCUCHECK_API_KEY:
    import logging
    logging.getLogger("docucheck").warning(
        "DOCUCHECK_API_KEY is not set in environment or .env. API requests requiring authorization will be rejected."
    )

DB_PATH = BASE_DIR / "docucheck.db"
UPLOADS_DIR = BASE_DIR / "uploads"
SAMPLES_DIR = BASE_DIR / "samples"

UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
SAMPLES_DIR.mkdir(parents=True, exist_ok=True)

MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024  # 10MB
