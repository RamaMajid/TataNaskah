import asyncio
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parents[1]))

from app.config import Settings
from app.schemas.ai import BlockDecision, ChunkDecision
from app.schemas.ir import Block, DocumentIR
from app.services.ai_processor import AIProcessor


def document(count: int = 17) -> DocumentIR:
    return DocumentIR(source_type="text", blocks=[Block(block_id=f"b-{i}", text=f"Paragraph {i}") for i in range(count)])


def test_chunking_keeps_all_blocks_and_context_overlap():
    chunks = AIProcessor.chunk_blocks(document().blocks)
    assert len(chunks) == 1
    assert [b.block_id for b in chunks[0]] == [f"b-{i}" for i in range(17)]


def test_format_only_is_verbatim_and_uses_fallback():
    result = asyncio.run(AIProcessor(Settings(gemini_api_key="")).process(document(2), "format_only"))
    assert result.fallback_used is True
    assert result.diff_items == []
    assert [item.corrected_text for item in result.decisions] == [None, None]


def test_format_only_skips_requester():
    calls = 0

    async def request(_: str) -> ChunkDecision:
        nonlocal calls
        calls += 1
        return ChunkDecision()

    result = asyncio.run(AIProcessor(Settings(gemini_api_key="test"), request).process(document(2), "format_only"))
    assert calls == 0
    assert result.fallback_used is True


def test_typo_diff_and_similarity_guard():
    async def request(_: str) -> ChunkDecision:
        return ChunkDecision(decisions=[
            BlockDecision(block_id="b-0", semantic_role="body_paragraph", has_typo=True, corrected_text="Paragraph 0.", correction_notes=["punctuation"]),
            BlockDecision(block_id="b-1", semantic_role="body_paragraph", has_typo=True, corrected_text="completely rewritten unrelated text", correction_notes=["rewrite"]),
        ])

    settings = Settings(gemini_api_key="test")
    result = asyncio.run(AIProcessor(settings, request).process(document(2), "typo_only", "en"))
    assert len(result.diff_items) == 1
    assert result.diff_items[0].corrected == "Paragraph 0."
    assert result.decisions[1].corrected_text is None


def test_retries_rate_limit_then_succeeds(monkeypatch):
    attempts = 0

    async def request(_: str) -> ChunkDecision:
        nonlocal attempts
        attempts += 1
        if attempts == 1:
            raise RuntimeError("429 Too Many Requests")
        return ChunkDecision(decisions=[BlockDecision(block_id="b-0", semantic_role="body_paragraph")])

    async def no_wait(_: float) -> None:
        return None

    monkeypatch.setattr("app.services.ai_processor.asyncio.sleep", no_wait)
    result = asyncio.run(AIProcessor(Settings(gemini_api_key="test"), request).process(document(1), "typo_only"))
    assert attempts == 2
    assert result.fallback_used is False


def test_prompt_includes_language_and_document_type_and_infers_auto_diff_language():
    captured: list[str] = []

    async def request(prompt: str) -> ChunkDecision:
        captured.append(prompt)
        return ChunkDecision(decisions=[
            BlockDecision(block_id="b-0", semantic_role="body_paragraph", has_typo=True, corrected_text="Penelitian yang menggunakan data primer.", correction_notes=["EYD V"]),
        ])

    doc = DocumentIR(source_type="text", blocks=[Block(block_id="b-0", text="Penelitian yang mengunakan data primer.")])
    result = asyncio.run(AIProcessor(Settings(gemini_api_key="test"), request).process(doc, "format_and_typo", "auto", document_type="skripsi"))
    assert captured
    assert "KBBI/EYD V" in captured[0]
    assert "skripsi" in captured[0].lower()
    assert result.diff_items[0].language == "id"
