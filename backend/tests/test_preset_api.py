import sys
from pathlib import Path

from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).parents[1]))

from app.main import app


def test_preset_catalog_has_valid_docx_metadata():
    with TestClient(app) as client:
        response = client.get("/api/templates/presets")
    assert response.status_code == 200
    presets = response.json()
    assert {preset["id"] for preset in presets} == {"skripsi_id_standard", "jurnal_umum", "laporan_formal"}
    assert all(preset["summary"]["normal_font"]["family"] for preset in presets)
