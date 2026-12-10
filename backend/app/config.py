from functools import lru_cache
from pathlib import Path
import tempfile

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "TataNaskah Backend"
    app_version: str = "0.1.0"
    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"
    database_url: str = ""
    cors_origins: list[str] | str = Field(default_factory=lambda: ["http://localhost:3000", "http://localhost:5173"])

    @property
    def cors_origin_list(self) -> list[str]:
        if isinstance(self.cors_origins, str):
            return [item.strip() for item in self.cors_origins.split(",") if item.strip()]
        return self.cors_origins
    workspace_root: Path = Path(tempfile.gettempdir()) / "tatanaskah"
    workspace_ttl_minutes: int = 15
    cleanup_interval_seconds: int = 60
    max_draft_bytes: int = 15 * 1024 * 1024
    max_template_bytes: int = 10 * 1024 * 1024
    max_raw_text_chars: int = 150_000
    max_docx_entries: int = 2_000
    max_docx_uncompressed_bytes: int = 100 * 1024 * 1024
    max_pdf_pages: int = 200

    model_config = SettingsConfigDict(env_file=".env", env_prefix="", extra="ignore")

    @property
    def ai_available(self) -> bool:
        return bool(self.gemini_api_key.strip())


@lru_cache
def get_settings() -> Settings:
    return Settings()
