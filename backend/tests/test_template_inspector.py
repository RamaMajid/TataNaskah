import io
import sys
from pathlib import Path

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.shared import Cm, Pt

sys.path.insert(0, str(Path(__file__).parents[1]))

from app.services.template_inspector import TemplateInspector


def test_inspects_margins_and_normal_style():
    document = Document()
    section = document.sections[0]
    section.top_margin = Cm(4)
    section.left_margin = Cm(4)
    section.bottom_margin = Cm(3)
    section.right_margin = Cm(3)
    normal = document.styles["Normal"]
    normal.font.name = "Times New Roman"
    normal.font.size = Pt(12)
    normal.paragraph_format.line_spacing = 1.5
    output = io.BytesIO()
    document.save(output)

    style = TemplateInspector().inspect(output.getvalue())
    assert style.margins.top_cm == 4
    assert style.margins.right_cm == 3
    assert style.normal_font.family == "Times New Roman"
    assert style.normal_font.size_pt == 12
    assert style.line_spacing == 1.5
    assert len(style.headings) == 3
