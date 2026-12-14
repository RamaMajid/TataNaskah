import io
import sys
import time
from pathlib import Path

from docx import Document
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).parents[1]))

from app.main import app


def draft_bytes() -> bytes:
    document = Document()
    document.add_paragraph("BAB I PENDAHULUAN")
    document.add_paragraph("Isi dokumen.")
    output = io.BytesIO()
    document.save(output)
    return output.getvalue()


def test_rejects_out_of_bounds_style_settings():
    with TestClient(app) as client:
        for field, value in (("font_size_pt", "19"), ("font_size_pt", "abc"), ("line_spacing", "NaN"), ("margin_top_cm", "0"), ("font_family", "Comic Sans MS")):
            response = client.post("/api/jobs", data={"raw_text": "Isi dokumen.", field: value})
            assert response.status_code == 400
            assert response.json()["error"]["code"] == "INVALID_STYLE_SETTINGS"


def test_job_lifecycle():
    with TestClient(app) as client:
        response = client.post("/api/jobs", files={"draft_file": ("draft.docx", draft_bytes(), "application/vnd.openxmlformats-officedocument.wordprocessingml.document")}, data={"mode": "format_only", "template_source": "auto_infer", "document_type": "umum"})
        assert response.status_code == 202
        assert response.json()["total_chunks"] == 0
        job_id = response.json()["job_id"]
        for _ in range(20):
            status_response = client.get(f"/api/jobs/{job_id}")
            if status_response.json()["status"] == "completed":
                break
            time.sleep(0.02)
        assert status_response.json()["status"] == "completed"
        assert status_response.json()["typo_check"] == "not_requested"
        download = client.get(f"/api/jobs/{job_id}/download")
        assert download.status_code == 200
        assert download.headers["content-type"].startswith("application/vnd.openxmlformats")
        assert client.get(f"/api/jobs/{job_id}").status_code == 404
