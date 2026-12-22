from __future__ import annotations

import asyncio
import json
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from pathlib import Path
from uuid import UUID

from app.config import get_settings
from app.schemas.ai import BlockDecision, DiffItem
from app.schemas.ir import DocumentIR
from app.schemas.job import DocumentType, JobStatus, Mode, TypoCheckStatus
from app.schemas.style import StyleSpec


@dataclass
class JobRecord:
    job_id: str
    workspace: Path
    original_name: str
    expires_at: datetime
    status: JobStatus = "queued"
    total_chunks: int = 0
    completed_chunks: int = 0
    current_step: str = "Menunggu antrean"
    mode: Mode = "format_only"
    document_type: DocumentType = "umum"
    style: StyleSpec | None = None
    typo_check: TypoCheckStatus | None = None
    formatting_summary: list[str] = field(default_factory=list)
    diff_items: list[DiffItem] = field(default_factory=list)
    rejected_diff_ids: list[str] = field(default_factory=list)
    output_filename: str | None = None
    export_text: str | None = None
    notes: list[str] = field(default_factory=list)
    error_code: str | None = None
    document: DocumentIR | None = None
    ai_decisions: list[BlockDecision] = field(default_factory=list)
    has_layout_template: bool = False

    def save_metadata(self) -> None:
        if not self.workspace.exists():
            return
        payload = {
            "job_id": self.job_id,
            "original_name": self.original_name,
            "expires_at": self.expires_at.isoformat(),
            "status": self.status,
            "total_chunks": self.total_chunks,
            "completed_chunks": self.completed_chunks,
            "current_step": self.current_step,
            "mode": self.mode,
            "document_type": self.document_type,
            "style": self.style.model_dump() if self.style else None,
            "typo_check": self.typo_check,
            "formatting_summary": self.formatting_summary,
            "diff_items": [item.model_dump() for item in self.diff_items],
            "rejected_diff_ids": self.rejected_diff_ids,
            "output_filename": self.output_filename,
            "export_text": self.export_text,
            "notes": self.notes,
            "error_code": self.error_code,
            "has_layout_template": self.has_layout_template,
        }
        (self.workspace / "meta.json").write_text(json.dumps(payload), encoding="utf-8")
        if self.document is not None:
            rebuild_payload = {
                "document": self.document.model_dump(),
                "ai_decisions": [decision.model_dump() for decision in self.ai_decisions],
            }
            (self.workspace / "rebuild_state.json").write_text(json.dumps(rebuild_payload), encoding="utf-8")

    @classmethod
    def load_from_workspace(cls, workspace: Path) -> JobRecord | None:
        meta_path = workspace / "meta.json"
        if not meta_path.exists():
            return None
        try:
            data = json.loads(meta_path.read_text(encoding="utf-8"))
            expires_at = datetime.fromisoformat(data["expires_at"])
            if expires_at <= datetime.now(timezone.utc):
                return None
            record = cls(
                job_id=data["job_id"],
                workspace=workspace,
                original_name=data["original_name"],
                expires_at=expires_at,
                status=data["status"],
                total_chunks=data.get("total_chunks", 0),
                completed_chunks=data.get("completed_chunks", 0),
                current_step=data.get("current_step", "Menunggu antrean"),
                mode=data.get("mode", "format_only"),
                document_type=data.get("document_type", "umum"),
                style=StyleSpec.model_validate(data["style"]) if data.get("style") else None,
                typo_check=data.get("typo_check"),
                formatting_summary=data.get("formatting_summary", []),
                diff_items=[DiffItem.model_validate(item) for item in data.get("diff_items", [])],
                rejected_diff_ids=data.get("rejected_diff_ids", []),
                output_filename=data.get("output_filename"),
                export_text=data.get("export_text"),
                notes=data.get("notes", []),
                error_code=data.get("error_code"),
                has_layout_template=bool(data.get("has_layout_template", False)),
            )
            rebuild_path = workspace / "rebuild_state.json"
            if rebuild_path.exists():
                rebuild_data = json.loads(rebuild_path.read_text(encoding="utf-8"))
                record.document = DocumentIR.model_validate(rebuild_data["document"])
                record.ai_decisions = [BlockDecision.model_validate(item) for item in rebuild_data.get("ai_decisions", [])]
            return record
        except Exception:
            return None


class JobStore:
    def __init__(self, workspace_root: Path | None = None):
        self._jobs: dict[str, JobRecord] = {}
        self._lock = asyncio.Lock()
        self._workspace_root = workspace_root

    @property
    def workspace_root(self) -> Path:
        return self._workspace_root or get_settings().workspace_root

    async def create(
        self,
        job_id: str,
        workspace: Path,
        original_name: str,
        ttl_minutes: int,
        *,
        mode: Mode = "format_only",
        document_type: DocumentType = "umum",
    ) -> JobRecord:
        record = JobRecord(
            job_id=job_id,
            workspace=workspace,
            original_name=original_name,
            expires_at=datetime.now(timezone.utc) + timedelta(minutes=ttl_minutes),
            mode=mode,
            document_type=document_type,
        )
        record.save_metadata()
        async with self._lock:
            self._jobs[job_id] = record
        return record

    async def get(self, job_id: str) -> JobRecord | None:
        async with self._lock:
            record = self._jobs.get(job_id)
            if record is not None:
                return record
        try:
            UUID(job_id)
        except ValueError:
            return None
        candidate = self.workspace_root / job_id
        if candidate.parent != self.workspace_root or not candidate.is_dir():
            return None
        loaded = JobRecord.load_from_workspace(candidate)
        if loaded is not None:
            async with self._lock:
                self._jobs[job_id] = loaded
        return loaded

    async def delete(self, job_id: str) -> JobRecord | None:
        async with self._lock:
            record = self._jobs.pop(job_id, None)
        if record is not None:
            return record
        try:
            UUID(job_id)
        except ValueError:
            return None
        candidate = self.workspace_root / job_id
        if candidate.parent == self.workspace_root and candidate.is_dir():
            return JobRecord.load_from_workspace(candidate)
        return None

    async def purge_expired(self, now: datetime | None = None) -> list[JobRecord]:
        now = now or datetime.now(timezone.utc)
        async with self._lock:
            expired = [record for record in self._jobs.values() if record.expires_at <= now]
            for record in expired:
                self._jobs.pop(record.job_id, None)
        return expired


job_store = JobStore()
