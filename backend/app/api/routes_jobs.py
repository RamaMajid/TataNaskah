from __future__ import annotations

import math
import re
from pathlib import Path
from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, File, Form, HTTPException, Query, Request, UploadFile, status
from fastapi.responses import FileResponse
from starlette.background import BackgroundTask

from app.config import get_settings
from app.schemas.ai import BlockDecision
from app.schemas.ir import DocumentIR
from app.schemas.job import JobCreateResponse, JobDecisionsRequest, JobStatusResponse
from app.services.ai_processor import AIProcessor
from app.services.cleanup import WorkspaceManager
from app.services.docx_builder import DocxBuilder
from app.services.extractor import DocumentExtractor, ExtractionError
from app.services.job_store import JobRecord, job_store
from app.services.rate_limit import enforce_rate_limit
from app.services.template_inspector import TemplateInspector
from app.services.validation import validate_docx, validate_pdf, validate_raw_text

router = APIRouter()
settings = get_settings()
workspace_manager = WorkspaceManager(settings)
extractor = DocumentExtractor(settings)
inspector = TemplateInspector(settings)

DOCX_TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
PDF_TYPE = "application/pdf"
PRESET_DIR = Path(__file__).resolve().parents[1] / "templates" / "presets"
PRESETS = {
    "skripsi_id_standard": PRESET_DIR / "skripsi_id_standard.docx",
    "jurnal_umum": PRESET_DIR / "jurnal_umum.docx",
    "laporan_formal": PRESET_DIR / "laporan_formal.docx",
}


def _safe_name(name: str | None) -> str:
    cleaned = re.sub(r"[^A-Za-z0-9._-]+", "_", Path(name or "draft").name).strip("._")
    return cleaned or "draft"


def _invalid(message: str, fields: dict[str, str] | None = None) -> HTTPException:
    return HTTPException(status_code=400, detail={"code": message, "fields": fields or {}})


def _style_numbers(*values: str | None) -> tuple[float | None, ...]:
    try:
        numbers = tuple(float(value) if value is not None else None for value in values)
    except ValueError as exc:
        raise _invalid("INVALID_STYLE_SETTINGS") from exc
    if any(value is not None and not math.isfinite(value) for value in numbers):
        raise _invalid("INVALID_STYLE_SETTINGS")
    return numbers


def _compose_export_text(document: DocumentIR, decisions: list[BlockDecision]) -> str:
    corrected = {item.block_id: item.corrected_text for item in decisions if item.corrected_text}
    parts: list[str] = []
    for block in document.blocks:
        value = corrected.get(block.block_id, block.text).strip()
        if value:
            parts.append(value)
    return "\n\n".join(parts)


def _effective_decisions(record: JobRecord) -> list[BlockDecision]:
    rejected_blocks = {item.block_id for item in record.diff_items if item.diff_id in set(record.rejected_diff_ids)}
    if not rejected_blocks:
        return record.ai_decisions
    return [
        decision.model_copy(update={"corrected_text": None, "has_typo": False})
        if decision.block_id in rejected_blocks
        else decision
        for decision in record.ai_decisions
    ]


def _serialize_job(record: JobRecord) -> JobStatusResponse:
    progress = _job_progress(record)
    return JobStatusResponse(
        job_id=record.job_id,
        status=record.status,
        progress_percent=progress,
        current_step=record.current_step,
        total_chunks=record.total_chunks,
        completed_chunks=record.completed_chunks,
        style_applied=record.style.model_dump() if record.style else None,
        typo_check=record.typo_check,
        formatting_summary=record.formatting_summary,
        diff_items=[item.model_dump() for item in record.diff_items],
        rejected_diff_ids=record.rejected_diff_ids,
        output_filename=record.output_filename,
        export_text=record.export_text,
        download_ready=record.status == "completed" and (record.workspace / "output.docx").exists(),
        error_code=record.error_code,
        notes=record.notes,
        expires_at=record.expires_at,
    )


@router.post("/jobs", response_model=JobCreateResponse, status_code=status.HTTP_202_ACCEPTED)
async def create_job(
    request: Request,
    background_tasks: BackgroundTasks,
    draft_file: Annotated[UploadFile | None, File()] = None,
    raw_text: Annotated[str | None, Form()] = None,
    mode: Annotated[str, Form()] = "format_only",
    template_source: Annotated[str, Form()] = "auto_infer",
    template_file: Annotated[UploadFile | None, File()] = None,
    preset_id: Annotated[str | None, Form()] = None,
    language: Annotated[str, Form()] = "auto",
    document_type: Annotated[str, Form()] = "umum",
    font_family: Annotated[str | None, Form()] = None,
    font_size_pt: Annotated[str | None, Form()] = None,
    line_spacing: Annotated[str | None, Form()] = None,
    margin_top_cm: Annotated[str | None, Form()] = None,
    margin_left_cm: Annotated[str | None, Form()] = None,
    margin_bottom_cm: Annotated[str | None, Form()] = None,
    margin_right_cm: Annotated[str | None, Form()] = None,
):
    current_settings = get_settings()
    await enforce_rate_limit(
        request,
        scope="jobs_create",
        limit=current_settings.rate_limit_jobs_per_minute,
        enabled=current_settings.rate_limit_enabled,
    )
    if mode not in {"format_only", "typo_only", "format_and_typo"}:
        raise _invalid("INVALID_MODE")
    if template_source not in {"custom_upload", "preset", "auto_infer"}:
        raise _invalid("INVALID_TEMPLATE_SOURCE")
    if language not in {"auto", "id", "en", "mixed"}:
        raise _invalid("INVALID_LANGUAGE")
    if document_type not in {"skripsi", "jurnal", "umum"}:
        raise _invalid("INVALID_DOCUMENT_TYPE")
    if font_family is not None and font_family not in {"Times New Roman", "Arial", "Calibri", "Aptos", "Garamond", "Georgia", "Cambria"}:
        raise _invalid("INVALID_STYLE_SETTINGS")
    font_size_pt, line_spacing, margin_top_cm, margin_left_cm, margin_bottom_cm, margin_right_cm = _style_numbers(
        font_size_pt, line_spacing, margin_top_cm, margin_left_cm, margin_bottom_cm, margin_right_cm
    )
    if font_size_pt is not None and not 9 <= font_size_pt <= 18:
        raise _invalid("INVALID_STYLE_SETTINGS")
    if line_spacing is not None and not 1 <= line_spacing <= 2.5:
        raise _invalid("INVALID_STYLE_SETTINGS")
    margin_values = (margin_top_cm, margin_left_cm, margin_bottom_cm, margin_right_cm)
    if any(value is not None and not 1 <= value <= 6 for value in margin_values):
        raise _invalid("INVALID_STYLE_SETTINGS")
    if bool(draft_file) == bool(raw_text):
        raise _invalid("DRAFT_REQUIRED")
    if template_source == "custom_upload" and template_file is None:
        raise _invalid("TEMPLATE_REQUIRED")
    if template_source == "preset" and preset_id not in PRESETS:
        raise _invalid("INVALID_PRESET")

    job_id, workspace = workspace_manager.create()
    try:
        draft_bytes, original_name, source_type = await _read_draft(draft_file, raw_text)
        template_bytes = None
        if template_file:
            template_bytes = await template_file.read()
            validate_docx(template_bytes, settings=current_settings, max_bytes=current_settings.max_template_bytes)
        elif preset_id:
            template_bytes = PRESETS[preset_id].read_bytes()
        record = await job_store.create(
            job_id,
            workspace,
            original_name,
            current_settings.workspace_ttl_minutes,
            mode=mode,
            document_type=document_type,
        )
        background_tasks.add_task(
            _run_job,
            record,
            draft_bytes,
            source_type,
            template_bytes,
            mode,
            template_source,
            language,
            document_type,
            font_family,
            font_size_pt,
            line_spacing,
            margin_values,
        )
        return JobCreateResponse(job_id=job_id, status="queued", total_chunks=0, expires_at=record.expires_at)
    except (ValueError, ExtractionError) as exc:
        workspace_manager.remove(job_id)
        raise _invalid(str(exc)) from exc
    except Exception:
        workspace_manager.remove(job_id)
        raise


async def _read_draft(draft_file: UploadFile | None, raw_text: str | None) -> tuple[bytes, str, str]:
    current_settings = get_settings()
    if raw_text is not None:
        validate_raw_text(raw_text, max_chars=current_settings.max_raw_text_chars)
        return raw_text.encode("utf-8"), "pasted_text", "text"
    assert draft_file is not None
    data = await draft_file.read()
    content_type = draft_file.content_type or ""
    name = _safe_name(draft_file.filename)
    if content_type == DOCX_TYPE or name.lower().endswith(".docx"):
        validate_docx(data, settings=current_settings, max_bytes=current_settings.max_draft_bytes)
        return data, name, "docx"
    if content_type == PDF_TYPE or name.lower().endswith(".pdf"):
        validate_pdf(data, max_bytes=current_settings.max_draft_bytes)
        return data, name, "pdf"
    raise ValueError("INVALID_FILE_TYPE")


async def _run_job(
    record: JobRecord,
    draft_bytes: bytes,
    source_type: str,
    template_bytes: bytes | None,
    mode: str,
    template_source: str,
    language: str,
    document_type: str,
    font_family: str | None,
    font_size_pt: float | None,
    line_spacing: float | None,
    margin_values: tuple[float | None, ...],
) -> None:
    try:
        record.status = "extracting"
        record.current_step = "Mengekstrak dokumen"
        document = (
            extractor.from_docx(draft_bytes, validated=True)
            if source_type == "docx"
            else extractor.from_pdf(draft_bytes, validated=True)
            if source_type == "pdf"
            else extractor.from_text(draft_bytes.decode("utf-8"), validated=True)
        )
        record.total_chunks = len(AIProcessor.chunk_blocks(document.blocks))
        record.save_metadata()

        record.status = "inspecting_template"
        record.current_step = "Memeriksa template"
        if template_bytes:
            style = inspector.inspect(template_bytes, "custom_upload" if template_source == "custom_upload" else "preset", validated=True)
        else:
            style = inspector.auto_infer(document)
        if mode != "typo_only":
            style = style.model_copy(
                update={
                    "normal_font": style.normal_font.model_copy(
                        update={"family": font_family or style.normal_font.family, "size_pt": font_size_pt or style.normal_font.size_pt}
                    ),
                    "line_spacing": line_spacing if line_spacing is not None else style.line_spacing,
                    "margins": style.margins.model_copy(
                        update={key: value for key, value in zip(("top_cm", "left_cm", "bottom_cm", "right_cm"), margin_values) if value is not None}
                    ),
                    "alignment": "justify",
                }
            )
        record.style = style
        record.save_metadata()

        record.status = "processing_ai"
        record.current_step = "Menganalisis struktur dokumen"

        async def on_chunk_complete(completed: int, total: int) -> None:
            record.completed_chunks = completed
            record.total_chunks = total
            record.save_metadata()

        result = await AIProcessor(get_settings()).process(document, mode, language, on_chunk_complete, document_type)
        record.completed_chunks = result.chunks_completed
        record.diff_items = result.diff_items
        record.document = document
        record.ai_decisions = result.decisions
        record.notes.extend(result.notes)
        checked_all_blocks = {item.block_id for item in result.decisions} == {block.block_id for block in document.blocks}
        record.typo_check = "not_requested" if mode == "format_only" else "completed" if result.ai_used and checked_all_blocks else "incomplete"
        record.status = "building_docx"
        record.current_step = "Membangun DOCX"
        layout_bytes = draft_bytes if mode == "typo_only" and source_type == "docx" else template_bytes
        if layout_bytes is not None:
            (record.workspace / "layout.docx").write_bytes(layout_bytes)
            record.has_layout_template = True
        output_name = f"TataNaskah_{Path(record.original_name).stem}.docx"
        output_path = record.workspace / "output.docx"
        DocxBuilder().build(document, style, result.decisions, mode, output_path, layout_bytes, document_type)
        record.output_filename = output_name
        record.export_text = _compose_export_text(document, result.decisions)
        record.formatting_summary = (
            [f"Memproses {len(document.blocks)} blok dokumen."]
            if mode == "typo_only"
            else [
                f"Font isi: {style.normal_font.family} {style.normal_font.size_pt:g} pt.",
                f"Paragraf isi rata kiri-kanan dengan spasi {style.line_spacing:g}.",
                f"Margin halaman: atas {style.margins.top_cm:g} cm, kanan {style.margins.right_cm:g} cm, bawah {style.margins.bottom_cm:g} cm, kiri {style.margins.left_cm:g} cm.",
                f"Memproses {len(document.blocks)} blok dokumen.",
            ]
        )
        record.status = "completed"
        record.current_step = "Selesai"
        record.notes.append(f"output_name={output_name}")
        record.save_metadata()
    except Exception as exc:
        record.status = "failed"
        record.current_step = "Gagal"
        record.error_code = str(exc)[:100]
        record.save_metadata()


def _job_progress(record: JobRecord) -> int:
    if record.status == "completed":
        return 100
    if record.status == "building_docx":
        return 95
    if record.status == "processing_ai" and record.total_chunks:
        return 20 + min(70, int(record.completed_chunks / record.total_chunks * 70))
    return {"queued": 0, "extracting": 10, "inspecting_template": 20}.get(record.status, 0)


async def _consume_job(job_id: str) -> None:
    record = await job_store.delete(job_id)
    if record:
        workspace_manager.remove(job_id)


@router.get("/jobs/{job_id}", response_model=JobStatusResponse)
async def get_job(job_id: str):
    record = await job_store.get(job_id)
    if not record:
        raise HTTPException(status_code=404, detail="JOB_NOT_FOUND")
    return _serialize_job(record)


@router.post("/jobs/{job_id}/decisions", response_model=JobStatusResponse)
async def apply_job_decisions(job_id: str, payload: JobDecisionsRequest):
    record = await job_store.get(job_id)
    if not record:
        raise HTTPException(status_code=404, detail="JOB_NOT_FOUND")
    if record.status != "completed" or record.document is None or record.style is None:
        raise HTTPException(status_code=409, detail="JOB_NOT_READY")

    valid_ids = {item.diff_id for item in record.diff_items}
    unknown = sorted(diff_id for diff_id in payload.decisions if diff_id not in valid_ids)
    if unknown:
        raise _invalid("INVALID_DIFF_ID", {"decisions": f"diff_id tidak dikenal: {', '.join(unknown)}"})

    rejected = set(record.rejected_diff_ids)
    for diff_id, action in payload.decisions.items():
        if action == "rejected":
            rejected.add(diff_id)
        else:
            rejected.discard(diff_id)
    record.rejected_diff_ids = [item.diff_id for item in record.diff_items if item.diff_id in rejected]

    effective = _effective_decisions(record)
    layout_path = record.workspace / "layout.docx"
    layout_bytes = layout_path.read_bytes() if record.has_layout_template and layout_path.exists() else None
    output_path = record.workspace / "output.docx"
    DocxBuilder().build(record.document, record.style, effective, record.mode, output_path, layout_bytes, record.document_type)
    record.export_text = _compose_export_text(record.document, effective)
    record.save_metadata()
    return _serialize_job(record)


@router.get("/jobs/{job_id}/download")
async def download_job(job_id: str, consume: bool = Query(default=True)):
    record = await job_store.get(job_id)
    if not record or record.status != "completed":
        raise HTTPException(status_code=404, detail="OUTPUT_NOT_READY")
    output = record.workspace / "output.docx"
    if not output.exists():
        raise HTTPException(status_code=404, detail="OUTPUT_NOT_FOUND")
    filename = record.output_filename or f"TataNaskah_{Path(record.original_name).stem}.docx"
    background = BackgroundTask(_consume_job, job_id) if consume else None
    return FileResponse(output, media_type=DOCX_TYPE, filename=filename, background=background)


@router.delete("/jobs/{job_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_job(job_id: str):
    record = await job_store.delete(job_id)
    if not record:
        raise HTTPException(status_code=404, detail="JOB_NOT_FOUND")
    workspace_manager.remove(job_id)
