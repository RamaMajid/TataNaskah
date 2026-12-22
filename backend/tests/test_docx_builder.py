import io
import sys
from pathlib import Path

from docx import Document
from docx.enum.section import WD_SECTION_START
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml.ns import qn
from docx.shared import Cm, Pt

sys.path.insert(0, str(Path(__file__).parents[1]))

from app.schemas.ai import BlockDecision
from app.schemas.ir import Block, DocumentIR, InlineRun
from app.schemas.style import FontSpec, HeadingSpec, StyleSpec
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
    front_matter, main = loaded.sections
    assert front_matter.start_type == WD_SECTION_START.NEW_PAGE
    assert front_matter._sectPr.find(qn("w:pgNumType")).get(qn("w:fmt")) == "lowerRoman"
    assert main._sectPr.find(qn("w:pgNumType")).get(qn("w:fmt")) == "decimal"
    assert main._sectPr.find(qn("w:pgNumType")).get(qn("w:start")) == "1"
    assert front_matter._sectPr.getparent().getparent() is loaded.paragraphs[0]._p
    assert main._sectPr.getparent() is loaded._element.body
    assert " PAGE " in front_matter.footer.paragraphs[0]._p.xml
    assert " PAGE " in main.footer.paragraphs[0]._p.xml
    assert [paragraph.text for paragraph in loaded.paragraphs] == ["KATA PENGANTAR", "BAB I PENDAHULUAN"]
    assert loaded.paragraphs[-1].text == "BAB I PENDAHULUAN"
    assert loaded.paragraphs[-1].paragraph_format.page_break_before is not True


def test_body_override_and_heading_style_are_applied(tmp_path: Path):
    document = DocumentIR(source_type="docx", blocks=[
        Block(block_id="b-1", text="BAB I", semantic_role="chapter_heading", runs=[InlineRun(text="BAB I")]),
        Block(block_id="b-2", text="Body text", semantic_role="body_paragraph", runs=[
            InlineRun(text="Body ", font_family="Calibri", font_size_pt=12),
            InlineRun(text="text", italic=True),
        ]),
        Block(block_id="b-3", text="BAB II", semantic_role="chapter_heading"),
        Block(block_id="b-4", text="2.1 Subheading", semantic_role="sub_heading_1"),
    ])
    style = StyleSpec(
        source="custom_upload",
        normal_font=FontSpec(family="Arial", size_pt=10),
        headings=[HeadingSpec(
            level=1, name="Heading 1", font=FontSpec(family="Times New Roman", size_pt=16, bold=True),
            alignment="center", space_before_pt=18, space_after_pt=6,
        )],
    )
    output = tmp_path / "styled.docx"
    DocxBuilder().build(document, style, [], "format_only", output)
    heading, body, second_heading, subheading = Document(output).paragraphs
    assert heading.style.name == second_heading.style.name == "Heading 1"
    assert heading.alignment == WD_ALIGN_PARAGRAPH.CENTER
    assert heading.runs[0].font.name == "Times New Roman"
    assert heading.runs[0].font.size == Pt(16)
    assert heading.runs[0].bold is True
    assert heading.paragraph_format.space_before == Pt(18)
    assert heading.paragraph_format.space_after == Pt(6)
    assert heading.paragraph_format.page_break_before is not True
    assert second_heading.paragraph_format.page_break_before is True
    assert subheading.style.name == "Heading 2"
    assert subheading.paragraph_format.page_break_before is not True
    assert second_heading.paragraph_format.keep_with_next is True
    assert subheading.paragraph_format.keep_with_next is True
    assert body.alignment == WD_ALIGN_PARAGRAPH.JUSTIFY
    assert all(run.font.name == "Arial" and run.font.size == Pt(10) for run in body.runs)
    assert body.runs[-1].italic is True
    assert body.paragraph_format.page_break_before is not True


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
    assert loaded.paragraphs[0].runs[-1].bold is not True


def test_corrected_paragraph_keeps_isolated_italic_from_bleeding(tmp_path: Path):
    document = DocumentIR(source_type="docx", blocks=[
        Block(
            block_id="b-1",
            text="Metode machine learning mengunakan data primer.",
            semantic_role="body_paragraph",
            runs=[
                InlineRun(text="Metode "),
                InlineRun(text="machine learning", italic=True),
                InlineRun(text=" mengunakan data primer."),
            ],
        ),
    ])
    output = tmp_path / "isolated.docx"
    DocxBuilder().build(
        document,
        StyleSpec(source="auto_infer"),
        [BlockDecision(block_id="b-1", semantic_role="body_paragraph", corrected_text="Metode machine learning menggunakan data primer.", has_typo=True)],
        "format_and_typo",
        output,
    )
    loaded = Document(output)
    paragraph = loaded.paragraphs[0]
    assert paragraph.text == "Metode machine learning menggunakan data primer."
    italic_runs = [run.text for run in paragraph.runs if run.italic]
    plain_runs = [run.text for run in paragraph.runs if not run.italic]
    assert "".join(italic_runs) == "machine learning"
    assert "menggunakan" in "".join(plain_runs)


def test_typo_only_in_place_preserves_per_run_italic(tmp_path: Path):
    source = Document()
    p = source.add_paragraph()
    p.add_run("Metode ")
    p.add_run("machine learning").italic = True
    p.add_run(" mengunakan data.")
    buf = io.BytesIO()
    source.save(buf)

    document = DocumentIR(source_type="docx", blocks=[
        Block(
            block_id="b-1",
            text="Metode machine learning mengunakan data.",
            runs=[
                InlineRun(text="Metode "),
                InlineRun(text="machine learning", italic=True),
                InlineRun(text=" mengunakan data."),
            ],
        )
    ])
    output = tmp_path / "inplace.docx"
    DocxBuilder().build(
        document,
        StyleSpec(source="auto_infer"),
        [BlockDecision(block_id="b-1", semantic_role="body_paragraph", corrected_text="Metode machine learning menggunakan data.", has_typo=True)],
        "typo_only",
        output,
        template_bytes=buf.getvalue(),
    )
    loaded = Document(output)
    paragraph = loaded.paragraphs[0]
    assert paragraph.text == "Metode machine learning menggunakan data."
    assert paragraph.runs[0].italic is not True
    assert paragraph.runs[1].italic is True
    assert paragraph.runs[1].text == "machine learning"
    assert paragraph.runs[2].italic is not True
    assert "menggunakan" in paragraph.runs[2].text
