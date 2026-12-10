from pathlib import Path

from fastapi import APIRouter, File, HTTPException, UploadFile

from app.config import get_settings
from app.services.template_inspector import TemplateInspector

router = APIRouter()
PRESET_DIR = Path(__file__).resolve().parents[1] / "templates" / "presets"


@router.get("/templates/presets")
def presets() -> list[dict[str, object]]:
    inspector = TemplateInspector(get_settings())
    result = []
    metadata = {
        "skripsi_id_standard": ("Skripsi Standar Indonesia (4-4-3-3, TNR 12pt)", "skripsi", "id"),
        "jurnal_umum": ("Jurnal Umum (A4, TNR 12pt)", "jurnal", "universal"),
    }
    for preset_id, (name, category, language) in metadata.items():
        path = PRESET_DIR / f"{preset_id}.docx"
        style = inspector.inspect_path(str(path), "preset")
        result.append({"id": preset_id, "name": name, "category": category, "language": language, "summary": style.model_dump()})
    return result


@router.post("/templates/inspect")
async def inspect_template(template_file: UploadFile = File(...)) -> dict[str, object]:
    if template_file.content_type not in {"application/vnd.openxmlformats-officedocument.wordprocessingml.document", "application/octet-stream"}:
        raise HTTPException(status_code=400, detail="INVALID_FILE_TYPE")
    data = await template_file.read()
    try:
        style = TemplateInspector(get_settings()).inspect(data)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return style.model_dump()
