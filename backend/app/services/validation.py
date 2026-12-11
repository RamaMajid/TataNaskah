from __future__ import annotations

import io
import zipfile
from pathlib import Path

from app.config import Settings

DOCX_CONTENT_TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"


def validate_docx(data: bytes, *, settings: Settings, max_bytes: int) -> None:
    if len(data) > max_bytes:
        raise ValueError("FILE_TOO_LARGE")
    if not data.startswith(b"PK\x03\x04"):
        raise ValueError("INVALID_FILE_TYPE")
    try:
        with zipfile.ZipFile(io.BytesIO(data)) as archive:
            names = set(archive.namelist())
            if "[Content_Types].xml" not in names or "word/document.xml" not in names:
                raise ValueError("INVALID_FILE_TYPE")
            if len(names) > settings.max_docx_entries:
                raise ValueError("ZIP_BOMB")
            total = 0
            for info in archive.infolist():
                if info.filename.startswith(("/", "\\")) or ".." in Path(info.filename).parts:
                    raise ValueError("INVALID_ARCHIVE_PATH")
                total += info.file_size
                if total > settings.max_docx_uncompressed_bytes:
                    raise ValueError("ZIP_BOMB")
                if info.file_size > settings.max_docx_uncompressed_bytes:
                    raise ValueError("ZIP_BOMB")
            for name in names:
                if name.lower().endswith((".xml", ".rels")):
                    content = archive.read(name)
                    upper = content.upper()
                    if b"<!DOCTYPE" in upper or b"<!ENTITY" in upper:
                        raise ValueError("UNSAFE_XML")
                    if b"TARGETMODE=\"EXTERNAL\"" in upper and not name.lower().endswith(".rels"):
                        raise ValueError("UNSAFE_XML")
    except zipfile.BadZipFile as exc:
        raise ValueError("INVALID_FILE_TYPE") from exc


def validate_pdf(data: bytes, *, max_bytes: int) -> None:
    if len(data) > max_bytes:
        raise ValueError("FILE_TOO_LARGE")
    if not data.startswith(b"%PDF-"):
        raise ValueError("INVALID_FILE_TYPE")


def validate_raw_text(text: str, *, max_chars: int) -> None:
    if not text.strip():
        raise ValueError("EMPTY_TEXT")
    if len(text) > max_chars:
        raise ValueError("TEXT_TOO_LARGE")
