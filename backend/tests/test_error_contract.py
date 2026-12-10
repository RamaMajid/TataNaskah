import sys
from pathlib import Path

from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).parents[1]))

from app.main import app


def test_invalid_job_request_uses_standard_error_shape():
    with TestClient(app) as client:
        response = client.post("/api/jobs", data={"mode": "invalid"})
    assert response.status_code == 400
    payload = response.json()["error"]
    assert set(payload) == {"code", "message", "fields", "request_id"}
    assert payload["code"] == "INVALID_MODE"


def test_missing_multipart_field_uses_standard_error_shape():
    with TestClient(app) as client:
        response = client.post("/api/templates/inspect")
    assert response.status_code == 400
    payload = response.json()["error"]
    assert payload["code"] == "INVALID_REQUEST"
    assert payload["request_id"].startswith("req_")
