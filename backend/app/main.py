from __future__ import annotations

import asyncio
import uuid
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.routes_health import router as health_router
from app.api.routes_jobs import router as jobs_router
from app.api.routes_templates import router as templates_router
from app.config import get_settings
from app.services.cleanup import WorkspaceManager
from app.services.job_store import job_store


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    manager = WorkspaceManager(settings)
    stop = asyncio.Event()

    async def sweep() -> None:
        while not stop.is_set():
            await asyncio.sleep(settings.cleanup_interval_seconds)
            manager.purge_expired()
            for record in await job_store.purge_expired():
                manager.remove(record.job_id)

    task = asyncio.create_task(sweep())
    yield
    stop.set()
    task.cancel()
    await asyncio.gather(task, return_exceptions=True)


settings = get_settings()
app = FastAPI(title=settings.app_name, version=settings.app_version, lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=settings.cors_origin_list, allow_credentials=True, allow_methods=["*"], allow_headers=["*"])


@app.middleware("http")
async def request_id_middleware(request: Request, call_next):
    request_id = f"req_{uuid.uuid4().hex}"
    request.state.request_id = request_id
    try:
        response = await call_next(request)
    except Exception:
        return JSONResponse(status_code=500, content={"error": {"code": "INTERNAL_ERROR", "message": "Terjadi kesalahan internal.", "fields": {}, "request_id": request_id}})
    response.headers["X-Request-ID"] = request_id
    return response


def _error_payload(
    request: Request,
    code: str,
    message: str,
    fields: dict[str, str] | None = None,
    status_code: int = 400,
    headers: dict[str, str] | None = None,
) -> JSONResponse:
    request_id = getattr(request.state, "request_id", f"req_{uuid.uuid4().hex}")
    return JSONResponse(
        status_code=status_code,
        content={"error": {"code": code, "message": message, "fields": fields or {}, "request_id": request_id}},
        headers=headers,
    )


@app.exception_handler(RequestValidationError)
async def request_validation_handler(request: Request, exc: RequestValidationError):
    fields = {".".join(str(part) for part in error.get("loc", [])): error.get("msg", "Invalid input") for error in exc.errors()}
    return _error_payload(request, "INVALID_REQUEST", "Request tidak valid.", fields)


@app.exception_handler(HTTPException)
async def http_exception_handler(request: Request, exc: HTTPException):
    detail = exc.detail if isinstance(exc.detail, dict) else {"code": str(exc.detail), "fields": {}}
    return _error_payload(
        request,
        detail.get("code", "HTTP_ERROR"),
        detail.get("message", "Request tidak dapat diproses."),
        detail.get("fields", {}),
        exc.status_code,
        headers=dict(exc.headers) if exc.headers else None,
    )


@app.exception_handler(ValueError)
async def value_error_handler(request: Request, exc: ValueError):
    code = str(exc)
    messages = {
        "INVALID_FILE_TYPE": "Format file tidak didukung.",
        "FILE_TOO_LARGE": "Ukuran file melebihi batas.",
        "ZIP_BOMB": "Arsip dokumen terlalu besar untuk diproses dengan aman.",
        "UNSAFE_XML": "Dokumen mengandung XML yang tidak aman.",
        "EMPTY_OR_SCANNED_PDF": "PDF kosong atau berbasis scan. Unggah PDF berbasis teks atau DOCX.",
        "EMPTY_TEXT": "Teks tidak boleh kosong.",
        "TEXT_TOO_LARGE": "Teks melebihi batas 150.000 karakter.",
    }
    return _error_payload(request, code, messages.get(code, "Input tidak valid."))


app.include_router(health_router, prefix="/api")
app.include_router(templates_router, prefix="/api")
app.include_router(jobs_router, prefix="/api")
