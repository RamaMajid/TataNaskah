from __future__ import annotations

import asyncio
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from pathlib import Path

from app.schemas.ai import DiffItem
from app.schemas.job import JobStatus, TypoCheckStatus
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
    style: StyleSpec | None = None
    typo_check: TypoCheckStatus | None = None
    formatting_summary: list[str] = field(default_factory=list)
    diff_items: list[DiffItem] = field(default_factory=list)
    notes: list[str] = field(default_factory=list)
    error_code: str | None = None


class JobStore:
    def __init__(self):
        self._jobs: dict[str, JobRecord] = {}
        self._lock = asyncio.Lock()

    async def create(self, job_id: str, workspace: Path, original_name: str, ttl_minutes: int) -> JobRecord:
        record = JobRecord(job_id=job_id, workspace=workspace, original_name=original_name, expires_at=datetime.now(timezone.utc) + timedelta(minutes=ttl_minutes))
        async with self._lock:
            self._jobs[job_id] = record
        return record

    async def get(self, job_id: str) -> JobRecord | None:
        async with self._lock:
            return self._jobs.get(job_id)

    async def delete(self, job_id: str) -> JobRecord | None:
        async with self._lock:
            return self._jobs.pop(job_id, None)

    async def purge_expired(self, now: datetime | None = None) -> list[JobRecord]:
        now = now or datetime.now(timezone.utc)
        async with self._lock:
            expired = [record for record in self._jobs.values() if record.expires_at <= now]
            for record in expired:
                self._jobs.pop(record.job_id, None)
        return expired


job_store = JobStore()
