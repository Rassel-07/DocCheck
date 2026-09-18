import os
import sys
import json
from pathlib import Path
from fastapi.testclient import TestClient

# Ensure backend root is on sys.path
backend_dir = Path(__file__).resolve().parent
sys.path.insert(0, str(backend_dir))

from app.main import app
from app.config import DOCUCHECK_API_KEY

def run_test():
    samples_dir = backend_dir / "samples"
    sample_files = list(samples_dir.glob("*.*"))
    
    if not sample_files:
        print("[-] No sample files found in backend/samples.")
        return
        
    target_file = sample_files[0]
    print(f"[+] Testing /extract endpoint with file: {target_file.name}")
    
    client = TestClient(app)
    
    with open(target_file, "rb") as f:
        file_bytes = f.read()
        
    mime_type = "image/png"
    if target_file.suffix.lower() == ".pdf":
        mime_type = "application/pdf"
    elif target_file.suffix.lower() in [".jpg", ".jpeg"]:
        mime_type = "image/jpeg"
        
    headers = {"X-API-Key": DOCUCHECK_API_KEY}
    response = client.post(
        "/extract",
        files={"file": (target_file.name, file_bytes, mime_type)},
        headers=headers
    )
    
    print(f"[+] HTTP Response Status: {response.status_code}")
    print("[+] Response Payload:")
    try:
        data = response.json()
        print(json.dumps(data, indent=2))
    except Exception:
        print(response.text)
        
if __name__ == "__main__":
    run_test()
