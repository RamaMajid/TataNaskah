import io
import sys
from pathlib import Path

import pytest
from docx import Document
from docx.shared import Pt

sys.path.insert(0, str(Path(__file__).parents[1]))

from app.services.extractor import DocumentExtractor, ExtractionError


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
    ir = DocumentExtractor().from_text("BAB I PENDAHULUAN\n\n1.1 Latar Belakang\n\nIsi penelitian.")
    assert [block.semantic_role for block in ir.blocks] == ["chapter_heading", "sub_heading_1", "body_paragraph"]


def test_rejects_empty_pdf():
    with pytest.raises(ExtractionError, match="INVALID_FILE_TYPE"):
        DocumentExtractor().from_pdf(b"not a pdf")
