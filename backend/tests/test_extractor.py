import io
import sys
from pathlib import Path

import pytest
from docx import Document

sys.path.insert(0, str(Path(__file__).parents[1]))

from app.services.extractor import DocumentExtractor, ExtractionError

FIXTURES = Path(__file__).parent / "fixtures"


def docx_bytes() -> bytes:
    document = Document()
    paragraph = document.add_paragraph()
    paragraph.add_run("Teks ").bold = True
    paragraph.add_run("berformat")
    table = document.add_table(rows=1, cols=2)
    table.cell(0, 0).text = "A"
    table.cell(0, 1).text = "B"
    output = io.BytesIO()
    document.save(output)
    return output.getvalue()


def test_extracts_docx_runs_and_tables():
    ir = DocumentExtractor().from_docx(docx_bytes())
    assert ir.source_type == "docx"
    assert ir.blocks[0].runs[0].bold is True
    assert ir.blocks[-1].block_type == "table"
    assert ir.blocks[-1].rows == [["A", "B"]]


def test_extracts_raw_text_roles():
    ir = DocumentExtractor().from_text((FIXTURES / "mixed_raw.txt").read_text(encoding="utf-8"))
    roles = [block.semantic_role for block in ir.blocks]
    assert "chapter_heading" in roles
    assert "abstract_id" in roles
    assert "abstract_en" in roles
    assert "bibliography_entry" in roles


def test_extracts_text_pdf_fixture():
    ir = DocumentExtractor().from_pdf((FIXTURES / "english_journal.pdf").read_bytes())
    assert ir.source_type == "pdf"
    assert ir.metadata["page_count"] == 1
    assert "text-based PDF fixture" in ir.blocks[0].text


def test_rejects_empty_pdf():
    with pytest.raises(ExtractionError, match="INVALID_FILE_TYPE"):
        DocumentExtractor().from_pdf(b"not a pdf")


def test_preserves_interleaved_table_order_and_detects_academic_roles():
    document = Document()
    document.add_paragraph("CHAPTER 1 INTRODUCTION")
    document.add_paragraph("Tabel 1 Ringkasan Data")
    table = document.add_table(rows=1, cols=2)
    table.cell(0, 0).text = "Kolom"
    table.cell(0, 1).text = "Nilai"
    document.add_paragraph("Paragraf penutup setelah tabel.")
    output = io.BytesIO()
    document.save(output)

    ir = DocumentExtractor().from_docx(output.getvalue())
    assert [block.block_type for block in ir.blocks] == ["paragraph", "paragraph", "table", "paragraph"]
    assert ir.blocks[0].semantic_role == "chapter_heading"
    assert ir.blocks[1].semantic_role == "table_caption"
    assert ir.blocks[2].rows == [["Kolom", "Nilai"]]
    assert ir.blocks[3].text == "Paragraf penutup setelah tabel."
