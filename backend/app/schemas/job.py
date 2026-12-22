from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field


JobStatus = Literal["queued", "extracting", "inspecting_template", "processing_ai", "building_docx", "completed", "failed", "expired"]
Mode = Literal["format_only", "typo_only", "format_and_typo"]
TemplateSource = Literal["custom_upload", "preset", "auto_infer"]
Language = Literal["auto", "id", "en", "mixed"]
DocumentType = Literal["skripsi", "jurnal", "umum"]
TypoCheckStatus = Literal["completed", "not_requested", "incomplete"]
JobDecisionAction = Literal["accepted", "rejected"]


class JobDecisionsRequest(BaseModel):
    decisions: dict[str, JobDecisionAction] = Field(default_factory=dict)


class JobCreateResponse(BaseModel):
    job_id: str
    status: Literal["queued"]
    total_chunks: int
    expires_at: datetime


class JobStatusResponse(BaseModel):
    job_id: str
    status: JobStatus
    progress_percent: int = Field(ge=0, le=100)
    current_step: str
    total_chunks: int
    completed_chunks: int
    style_applied: dict[str, object] | None = None
    typo_check: TypoCheckStatus | None = None
    formatting_summary: list[str] = Field(default_factory=list)
    diff_items: list[dict[str, object]] = Field(default_factory=list)
    rejected_diff_ids: list[str] = Field(default_factory=list)
    output_filename: str | None = None
    export_text: str | None = None
    download_ready: bool = False
    error_code: str | None = None
    notes: list[str] = Field(default_factory=list)
    expires_at: datetime
