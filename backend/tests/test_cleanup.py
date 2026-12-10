import time
from pathlib import Path

from app.config import Settings
from app.services.cleanup import WorkspaceManager


def test_workspace_is_removed_when_expired(tmp_path: Path):
    settings = Settings(workspace_root=tmp_path, workspace_ttl_minutes=0)
    manager = WorkspaceManager(settings)
    job_id, path = manager.create()
    (path / "draft.docx").write_bytes(b"x")
    time.sleep(0.01)
    assert manager.purge_expired() == 1
    assert not path.exists()
