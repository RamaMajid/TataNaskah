import sys
from pathlib import Path

from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).parents[1]))

from app.main import app


FIXTURE = Path(__file__).parent / "fixtures" / "custom_template.docx"


def test_inspect_accepts_valid_docx_when_browser_sends_generic_zip_mime():
    with TestClient(app) as client:
        response = client.post(
            "/api/templates/inspect",
            files={"template_file": ("template.docx", FIXTURE.read_bytes(), "application/zip")},
        )

    assert response.status_code == 200
    assert response.json()["source"] == "custom_upload"
