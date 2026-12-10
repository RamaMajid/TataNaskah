import io
import sys
from pathlib import Path

from docx import Document

sys.path.insert(0, str(Path(__file__).parents[1]))

from app.schemas.ai import BlockDecision
from app.schemas.ir import Block, DocumentIR, InlineRun
from app.schemas.style import StyleSpec
from app.services.docx_builder import DocxBuilder


def test_builds_valid_docx_with_emphasis_and_table(tmp_path: Path):
    document = DocumentIR(source_type="text", blocks=[
        Block(block_id="b-1", text="BAB I", semantic_role="chapter_heading"),
        Block(block_id="b-2", text="Isi penting", runs=[InlineRun(text="Isi ", bold=True), InlineRun(text="penting")]),
        Block(block_id="b-3", block_type="table", text="A | B", rows=[["A", "B"]]),
    ])
    output = tmp_path / "output.docx"
    DocxBuilder().build(document, StyleSpec(source="auto_infer"), [], "format_only", output)
    loaded = Document(output)
    assert [paragraph.text for paragraph in loaded.paragraphs] == ["BAB I", "Isi penting"]
    assert loaded.paragraphs[1].runs[0].bold is True
    assert loaded.tables[0].cell(0, 1).text == "B"
