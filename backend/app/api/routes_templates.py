from pathlib import Path

from fastapi import APIRouter, File, Request, UploadFile

from app.config import get_settings
from app.services.rate_limit import enforce_rate_limit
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
        "laporan_formal": ("Laporan Formal (A4, Calibri 11pt)", "umum", "universal"),
    }
    for preset_id, (name, category, language) in metadata.items():
        path = PRESET_DIR / f"{preset_id}.docx"
        if not path.exists():
            continue
        style = inspector.inspect_path(str(path), "preset")
        result.append({"id": preset_id, "name": name, "category": category, "language": language, "summary": style.model_dump()})
    return result


@router.post("/templates/inspect")
async def inspect_template(request: Request, template_file: UploadFile = File(...)) -> dict[str, object]:
    settings = get_settings()
    await enforce_rate_limit(
        request,
        scope="templates_inspect",
        limit=settings.rate_limit_inspect_per_minute,
        enabled=settings.rate_limit_enabled,
    )
    data = await template_file.read()
    try:
        style = TemplateInspector(settings).inspect(data)
    except ValueError as exc:
        raise ValueError(str(exc)) from exc
    return style.model_dump()
