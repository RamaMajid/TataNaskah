from __future__ import annotations

import shutil
import time
from pathlib import Path
from uuid import UUID, uuid4

from app.config import Settings


class WorkspaceManager:
    def __init__(self, settings: Settings | None = None):
        self.settings = settings or Settings()
        self.root = self.settings.workspace_root
        self.root.mkdir(parents=True, exist_ok=True)

    def create(self) -> tuple[str, Path]:
        job_id = str(uuid4())
        path = self.root / job_id
        path.mkdir(mode=0o700)
        return job_id, path

    def remove(self, job_id: str) -> None:
        try:
            UUID(job_id)
        except ValueError:
            return
        path = self.root / job_id
        if path.parent == self.root and path.exists():
            shutil.rmtree(path)

    def purge_expired(self) -> int:
        cutoff = time.time() - self.settings.workspace_ttl_minutes * 60
        removed = 0
        for path in self.root.iterdir():
            if path.is_dir() and path.stat().st_mtime < cutoff:
                shutil.rmtree(path, ignore_errors=True)
                removed += 1
        return removed
