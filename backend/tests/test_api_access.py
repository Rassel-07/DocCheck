import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.config import DOCUCHECK_API_KEY
from app.database import save_extraction, get_db_connection

client = TestClient(app)

def test_health():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"

def test_missing_api_key_unauthorized():
    response = client.get("/extractions")
    assert response.status_code == 401
    assert "Unauthorized" in response.json()["detail"]

def test_invalid_api_key_unauthorized():
    response = client.get("/extractions", headers={"X-API-Key": "wrong-key"})
    assert response.status_code == 401
    assert "Unauthorized" in response.json()["detail"]

def test_user_tenancy_data_isolation():
    # Setup test records for two distinct users
    user_a = "test_user_alpha"
    user_b = "test_user_beta"
    
    mock_data = {
        "vendor": "Alpha Store",
        "date": "2026-01-01",
        "line_items": [],
        "subtotal": 10.0,
        "tax": 1.0,
        "total": 11.0,
        "currency": "USD",
        "confidence": {"vendor": 1.0, "date": 1.0, "line_items": 1.0, "subtotal": 1.0, "tax": 1.0, "total": 1.0, "currency": 1.0}
    }
    
    rec_a = save_extraction("alpha.png", "/tmp/alpha.png", mock_data, owner_id=user_a)
    rec_b = save_extraction("beta.png", "/tmp/beta.png", mock_data, owner_id=user_b)
    
    headers_a = {"X-API-Key": DOCUCHECK_API_KEY, "X-User-Id": user_a}
    headers_b = {"X-API-Key": DOCUCHECK_API_KEY, "X-User-Id": user_b}
    
    # User A listing documents should see User A's record but NOT User B's record
    resp_a = client.get("/extractions", headers=headers_a)
    assert resp_a.status_code == 200
    ids_a = [r["id"] for r in resp_a.json()]
    assert rec_a["id"] in ids_a
    assert rec_b["id"] not in ids_a
    
    # User B listing documents should see User B's record but NOT User A's record
    resp_b = client.get("/extractions", headers=headers_b)
    assert resp_b.status_code == 200
    ids_b = [r["id"] for r in resp_b.json()]
    assert rec_b["id"] in ids_b
    assert rec_a["id"] not in ids_b
    
    # User B attempting to access User A's extraction directly should be 404 (IDOR prevented)
    idor_resp = client.get(f"/extractions/{rec_a['id']}", headers=headers_b)
    assert idor_resp.status_code == 404
    
    # User B attempting to confirm User A's extraction should be 404
    confirm_payload = {
        "vendor": "Tampered Vendor",
        "date": "2026-01-01",
        "line_items": [],
        "subtotal": 50.0,
        "tax": 5.0,
        "total": 55.0,
        "currency": "USD"
    }
    tamper_resp = client.post(f"/extractions/{rec_a['id']}/confirm", json=confirm_payload, headers=headers_b)
    assert tamper_resp.status_code == 404
