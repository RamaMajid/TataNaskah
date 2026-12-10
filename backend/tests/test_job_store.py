import asyncio
from datetime import datetime, timedelta, timezone
from pathlib import Path

from app.services.job_store import JobStore


def test_expired_jobs_are_removed_from_memory(tmp_path: Path):
    async def scenario():
        store = JobStore()
        record = await store.create("job-1", tmp_path, "draft.docx", 15)
        expired = await store.purge_expired(record.expires_at + timedelta(seconds=1))
        return expired, await store.get("job-1")

    expired, remaining = asyncio.run(scenario())
    assert [record.job_id for record in expired] == ["job-1"]
    assert remaining is None
