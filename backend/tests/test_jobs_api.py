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


def test_preview_download_rebuild_decisions_and_workspace_reload(monkeypatch):
    from app.schemas.ai import BlockDecision, DiffItem
    from app.services.ai_processor import AIProcessor, ProcessingResult
    from app.services.job_store import job_store

    async def fake_process(self, document, mode, language="auto", on_chunk_complete=None, document_type="umum"):
        block = document.blocks[0]
        corrected = block.text.replace("aktifitas", "aktivitas")
        return ProcessingResult(
            decisions=[BlockDecision(block_id=block.block_id, semantic_role="body_paragraph", has_typo=True, corrected_text=corrected, correction_notes=["KBBI"])],
            diff_items=[DiffItem(diff_id="d-001", block_id=block.block_id, language="id", original=block.text, corrected=corrected, reason="KBBI")],
            chunks_total=1,
            chunks_completed=1,
            ai_used=True,
            fallback_used=False,
            notes=[],
        )

    monkeypatch.setattr(AIProcessor, "process", fake_process)
    with TestClient(app) as client:
        response = client.post(
            "/api/jobs",
            data={"raw_text": "Laporan aktifitas riset lapangan.", "mode": "format_and_typo", "template_source": "preset", "preset_id": "laporan_formal", "language": "id", "document_type": "umum"},
        )
        assert response.status_code == 202
        job_id = response.json()["job_id"]
        for _ in range(20):
            status_payload = client.get(f"/api/jobs/{job_id}").json()
            if status_payload["status"] == "completed":
                break
            time.sleep(0.02)
        assert status_payload["status"] == "completed"
        assert status_payload["output_filename"] == "TataNaskah_pasted_text.docx"
        assert status_payload["export_text"] == "Laporan aktivitas riset lapangan."

        preview_download = client.get(f"/api/jobs/{job_id}/download?consume=false")
        assert preview_download.status_code == 200
        assert "aktivitas" in Document(io.BytesIO(preview_download.content)).paragraphs[0].text

        # Simulate multi-worker lookup by clearing in-memory cache so JobStore reloads meta.json from workspace.
        job_store._jobs.clear()
        reloaded = client.get(f"/api/jobs/{job_id}")
        assert reloaded.status_code == 200
        assert reloaded.json()["export_text"] == "Laporan aktivitas riset lapangan."

        rejected = client.post(f"/api/jobs/{job_id}/decisions", json={"decisions": {"d-001": "rejected"}})
        assert rejected.status_code == 200
        assert rejected.json()["rejected_diff_ids"] == ["d-001"]
        assert rejected.json()["export_text"] == "Laporan aktifitas riset lapangan."

        rebuilt_download = client.get(f"/api/jobs/{job_id}/download?consume=false")
        assert rebuilt_download.status_code == 200
        assert "aktifitas" in Document(io.BytesIO(rebuilt_download.content)).paragraphs[0].text

        accepted = client.post(f"/api/jobs/{job_id}/decisions", json={"decisions": {"d-001": "accepted"}})
        assert accepted.status_code == 200
        assert accepted.json()["rejected_diff_ids"] == []
        assert accepted.json()["export_text"] == "Laporan aktivitas riset lapangan."

        assert client.delete(f"/api/jobs/{job_id}").status_code == 204


def test_rate_limit_blocks_excess_job_creation(monkeypatch):
    from app.config import Settings

    monkeypatch.setattr("app.api.routes_jobs.get_settings", lambda: Settings(rate_limit_enabled=True, rate_limit_jobs_per_minute=2))
    with TestClient(app) as client:
        first = client.post("/api/jobs", data={"raw_text": "Satu.", "mode": "format_only"})
        second = client.post("/api/jobs", data={"raw_text": "Dua.", "mode": "format_only"})
        third = client.post("/api/jobs", data={"raw_text": "Tiga.", "mode": "format_only"})
        assert first.status_code == 202
        assert second.status_code == 202
        assert third.status_code == 429
        assert third.json()["error"]["code"] == "RATE_LIMITED"
        assert int(third.headers["retry-after"]) >= 1
