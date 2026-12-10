import io
import sys
import zipfile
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


def test_skripsi_page_number_fields_use_roman_and_decimal_sections(tmp_path: Path):
    document = DocumentIR(source_type="text", blocks=[
        Block(block_id="b-1", text="KATA PENGANTAR", semantic_role="body_paragraph"),
        Block(block_id="b-2", text="BAB I PENDAHULUAN", semantic_role="chapter_heading"),
    ])
    output = tmp_path / "skripsi.docx"
    DocxBuilder().build(document, StyleSpec(source="auto_infer"), [], "format_only", output, document_type="skripsi")
    loaded = Document(output)
    assert len(loaded.sections) == 2
    with zipfile.ZipFile(output) as archive:
        xml = archive.read("word/document.xml") + archive.read("word/footer1.xml")
    assert b'w:fmt="lowerRoman"' in xml
    assert b'w:fmt="decimal"' in xml
    assert b" PAGE " in xml


def test_typo_only_preserves_inline_emphasis(tmp_path: Path):
    document = DocumentIR(source_type="docx", blocks=[Block(block_id="b-1", text="Typo text", runs=[InlineRun(text="Typo", bold=True), InlineRun(text=" text")])])
    output = tmp_path / "output.docx"
    DocxBuilder().build(
        document,
        StyleSpec(source="auto_infer"),
        [BlockDecision(block_id="b-1", semantic_role="body_paragraph", corrected_text="Fixed text", has_typo=True)],
        "typo_only",
        output,
    )
    loaded = Document(output)
    assert loaded.paragraphs[0].text == "Fixed text"
    assert loaded.paragraphs[0].runs[0].bold is True
