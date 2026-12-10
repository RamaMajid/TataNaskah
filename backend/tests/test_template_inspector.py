import io
import sys
from pathlib import Path

from docx import Document
from docx.shared import Cm, Pt

sys.path.insert(0, str(Path(__file__).parents[1]))

from app.services.extractor import DocumentExtractor
from app.services.template_inspector import TemplateInspector

FIXTURES = Path(__file__).parent / "fixtures"


def test_inspects_margins_and_normal_style():
    style = TemplateInspector().inspect((FIXTURES / "custom_template.docx").read_bytes())
    assert style.margins.top_cm == 4
    assert style.margins.right_cm == 3
    assert style.normal_font.family == "Arial"
    assert style.normal_font.size_pt == 11
    assert style.line_spacing == 1.5
    assert style.first_line_indent_cm == 1
    assert len(style.headings) == 3


def test_auto_infer_uses_docx_run_font_metadata():
    document = DocumentExtractor().from_docx((FIXTURES / "messy_thesis_id.docx").read_bytes())
    style = TemplateInspector().auto_infer(document)
    assert style.source == "auto_infer"
    assert style.normal_font.family in {"Times New Roman", "Arial"}
    assert style.normal_font.size_pt == 12


def test_non_docx_auto_infer_uses_clean_defaults():
    document = DocumentExtractor().from_text("A short paragraph.")
    style = TemplateInspector().auto_infer(document)
    assert style.source == "auto_infer"
    assert style.normal_font.family == "Times New Roman"
