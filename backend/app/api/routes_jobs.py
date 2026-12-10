from __future__ import annotations

import re
import uuid
from pathlib import Path
from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, File, Form, HTTPException, Request, UploadFile, status
from fastapi.responses import FileResponse
from starlette.background import BackgroundTask

from app.config import get_settings
from app.schemas.job import JobCreateResponse, JobStatusResponse
from app.services.ai_processor import AIProcessor
from app.services.cleanup import WorkspaceManager
from app.services.docx_builder import DocxBuilder
from app.services.extractor import DocumentExtractor, ExtractionError
from app.services.job_store import JobRecord, job_store
from app.services.template_inspector import TemplateInspector
from app.services.validation import validate_docx, validate_pdf

router = APIRouter()
settings = get_settings()
workspace_manager = WorkspaceManager(settings)
extractor = DocumentExtractor(settings)
inspector = TemplateInspector(settings)

DOCX_TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
PDF_TYPE = "application/pdf"
PRESET_DIR = Path(__file__).resolve().parents[1] / "templates" / "presets"
PRESETS = {"skripsi_id_standard": PRESET_DIR / "skripsi_id_standard.docx", "jurnal_umum": PRESET_DIR / "jurnal_umum.docx"}


def _safe_name(name: str | None) -> str:
    cleaned = re.sub(r"[^A-Za-z0-9._-]+", "_", Path(name or "draft").name).strip("._")
    return cleaned or "draft"


def _invalid(message: str, fields: dict[str, str] | None = None) -> HTTPException:
    return HTTPException(status_code=400, detail={"code": message, "fields": fields or {}})


@router.post("/jobs", response_model=JobCreateResponse, status_code=status.HTTP_202_ACCEPTED)
async def create_job(
    background_tasks: BackgroundTasks,
    draft_file: Annotated[UploadFile | None, File()] = None,
    raw_text: Annotated[str | None, Form()] = None,
    mode: Annotated[str, Form()] = "format_only",
    template_source: Annotated[str, Form()] = "auto_infer",
    template_file: Annotated[UploadFile | None, File()] = None,
    preset_id: Annotated[str | None, Form()] = None,
    language: Annotated[str, Form()] = "auto",
    document_type: Annotated[str, Form()] = "umum",
):
    if mode not in {"format_only", "typo_only", "format_and_typo"}:
        raise _invalid("INVALID_MODE")
    if template_source not in {"custom_upload", "preset", "auto_infer"}:
        raise _invalid("INVALID_TEMPLATE_SOURCE")
    if language not in {"auto", "id", "en", "mixed"}:
        raise _invalid("INVALID_LANGUAGE")
    if document_type not in {"skripsi", "jurnal", "umum"}:
        raise _invalid("INVALID_DOCUMENT_TYPE")
    if bool(draft_file) == bool(raw_text):
        raise _invalid("DRAFT_REQUIRED")
    if template_source == "custom_upload" and template_file is None:
        raise _invalid("TEMPLATE_REQUIRED")
    if template_source == "preset" and preset_id not in PRESETS:
        raise _invalid("INVALID_PRESET")

    job_id, workspace = workspace_manager.create()
    try:
        draft_bytes, original_name, source_type = await _read_draft(draft_file, raw_text)
        document = extractor.from_docx(draft_bytes) if source_type == "docx" else extractor.from_pdf(draft_bytes) if source_type == "pdf" else extractor.from_text(draft_bytes.decode("utf-8"))
        template_bytes = None
        if template_file:
            template_bytes = await template_file.read()
            validate_docx(template_bytes, settings=settings, max_bytes=settings.max_template_bytes)
        elif preset_id:
            template_bytes = PRESETS[preset_id].read_bytes()
        style = inspector.inspect(template_bytes, "custom_upload" if template_file else "preset") if template_bytes else inspector.auto_infer(document)
        record = await job_store.create(job_id, workspace, original_name, settings.workspace_ttl_minutes)
        record.total_chunks = len(AIProcessor.chunk_blocks(document.blocks))
        record.style = style
        record.current_step = "Menunggu proses"
        background_tasks.add_task(_run_job, record, document, draft_bytes if source_type == "docx" else None, template_bytes, mode, language, document_type, style)
        return JobCreateResponse(job_id=job_id, status="queued", total_chunks=record.total_chunks, expires_at=record.expires_at)
    except (ValueError, ExtractionError) as exc:
        workspace_manager.remove(job_id)
        raise _invalid(str(exc)) from exc
    except Exception:
        workspace_manager.remove(job_id)
        raise


async def _read_draft(draft_file: UploadFile | None, raw_text: str | None) -> tuple[bytes, str, str]:
    if raw_text is not None:
        if len(raw_text) > settings.max_raw_text_chars:
            raise ValueError("TEXT_TOO_LARGE")
        return raw_text.encode("utf-8"), "pasted_text", "text"
    assert draft_file is not None
    data = await draft_file.read()
    content_type = draft_file.content_type or ""
    name = _safe_name(draft_file.filename)
    if content_type == DOCX_TYPE or name.lower().endswith(".docx"):
        validate_docx(data, settings=settings, max_bytes=settings.max_draft_bytes)
        return data, name, "docx"
    if content_type == PDF_TYPE or name.lower().endswith(".pdf"):
        validate_pdf(data, max_bytes=settings.max_draft_bytes)
        return data, name, "pdf"
    raise ValueError("INVALID_FILE_TYPE")


async def _run_job(record: JobRecord, document, draft_bytes: bytes | None, template_bytes: bytes | None, mode: str, language: str, document_type: str, style) -> None:
    try:
        record.status = "processing_ai"
        record.current_step = "Menganalisis struktur dokumen"
        result = await AIProcessor(settings).process(document, mode, language)
        record.completed_chunks = result.chunks_completed
        record.diff_items = result.diff_items
        record.notes.extend(result.notes)
        record.status = "building_docx"
        record.current_step = "Membangun DOCX"
        layout_bytes = draft_bytes if mode == "typo_only" and draft_bytes else template_bytes
        output_name = f"TataNaskah_{Path(record.original_name).stem}.docx"
        output_path = record.workspace / "output.docx"
        DocxBuilder().build(document, style, result.decisions, mode, output_path, layout_bytes, document_type)
        record.formatting_summary = [f"Style sumber: {style.source}.", f"Memproses {len(document.blocks)} blok dokumen."]
        record.status = "completed"
        record.current_step = "Selesai"
        record.notes.append(f"output_name={output_name}")
    except Exception as exc:
        record.status = "failed"
        record.current_step = "Gagal"
        record.error_code = str(exc)[:100]


async def _consume_job(job_id: str) -> None:
    record = await job_store.delete(job_id)
    if record:
        workspace_manager.remove(job_id)


@router.get("/jobs/{job_id}", response_model=JobStatusResponse)
async def get_job(job_id: str):
    record = await job_store.get(job_id)
    if not record:
        raise HTTPException(status_code=404, detail="JOB_NOT_FOUND")
    progress = 100 if record.status == "completed" else min(99, int(record.completed_chunks / record.total_chunks * 100)) if record.total_chunks else 0
    return JobStatusResponse(job_id=record.job_id, status=record.status, progress_percent=progress, current_step=record.current_step, total_chunks=record.total_chunks, completed_chunks=record.completed_chunks, style_applied=record.style.model_dump() if record.style else None, formatting_summary=record.formatting_summary, diff_items=[item.model_dump() for item in record.diff_items], download_ready=record.status == "completed" and (record.workspace / "output.docx").exists(), error_code=record.error_code, notes=record.notes, expires_at=record.expires_at)


@router.get("/jobs/{job_id}/download")
async def download_job(job_id: str):
    record = await job_store.get(job_id)
    if not record or record.status != "completed":
        raise HTTPException(status_code=404, detail="OUTPUT_NOT_READY")
    output = record.workspace / "output.docx"
    if not output.exists():
        raise HTTPException(status_code=404, detail="OUTPUT_NOT_FOUND")
    filename = f"TataNaskah_{Path(record.original_name).stem}.docx"
    return FileResponse(output, media_type=DOCX_TYPE, filename=filename, background=BackgroundTask(_consume_job, job_id))


@router.delete("/jobs/{job_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_job(job_id: str):
    record = await job_store.delete(job_id)
    if not record:
        raise HTTPException(status_code=404, detail="JOB_NOT_FOUND")
    workspace_manager.remove(job_id)
