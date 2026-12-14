from __future__ import annotations

import io
from pathlib import Path

from docx import Document
from docx.enum.section import WD_SECTION_START
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt

from app.schemas.ai import BlockDecision
from app.schemas.ir import DocumentIR
from app.schemas.job import DocumentType, Mode
from app.schemas.style import StyleSpec


class DocxBuilder:
    def build(
        self,
        document: DocumentIR,
        style: StyleSpec,
        decisions: list[BlockDecision],
        mode: Mode,
        output_path: Path,
        template_bytes: bytes | None = None,
        document_type: DocumentType = "umum",
    ) -> None:
        if mode == "typo_only" and template_bytes:
            target = Document(io.BytesIO(template_bytes))
            self._replace_template_content(target, document, decisions)
        else:
            target = Document(io.BytesIO(template_bytes)) if template_bytes else Document()
            self._apply_page_style(target, style)
            self._clear_body(target)
            self._append_blocks(target, document, decisions, style)
            self._apply_report_pagination(target)
            if document_type == "skripsi":
                self._apply_thesis_section_breaks(target)
        output_path.parent.mkdir(parents=True, exist_ok=True)
        target.save(output_path)

    def _replace_template_content(self, target: Document, document: DocumentIR, decisions: list[BlockDecision]) -> None:
        corrected = {item.block_id: item.corrected_text for item in decisions if item.corrected_text}
        paragraph_blocks = [block for block in document.blocks if block.block_type == "paragraph"]
        for paragraph, block in zip((item for item in target.paragraphs if item.text.strip() or item.runs), paragraph_blocks):
            if block.block_id in corrected:
                self._replace_paragraph_text(paragraph, corrected[block.block_id])


    def _append_blocks(self, target: Document, document: DocumentIR, decisions: list[BlockDecision], style: StyleSpec) -> None:
        decisions_by_id = {decision.block_id: decision for decision in decisions}
        corrected = {item.block_id: item.corrected_text for item in decisions if item.corrected_text}
        for block in document.blocks:
            if block.block_type == "table":
                table = target.add_table(rows=len(block.rows), cols=max((len(row) for row in block.rows), default=1))
                for row_index, row in enumerate(block.rows):
                    for cell_index, value in enumerate(row):
                        table.cell(row_index, cell_index).text = value
                continue
            role = decisions_by_id.get(block.block_id).semantic_role if block.block_id in decisions_by_id else None
            role = role or block.semantic_role
            paragraph = target.add_paragraph(style=self._style_for_role(role))
            self._append_runs(paragraph, block, corrected.get(block.block_id, block.text), style, role)

    def _append_runs(self, paragraph, block, text: str, style: StyleSpec, role: str | None) -> None:
        heading = self._heading_for_role(style, role)
        font = heading.font if heading else style.normal_font
        if block.runs and text == block.text:
            for run in block.runs:
                output = paragraph.add_run(run.text)
                output.bold = (heading.font.bold if heading else False) or run.bold
                output.italic = (heading.font.italic if heading else False) or run.italic
                output.underline = run.underline
                output.font.superscript = run.superscript
                output.font.subscript = run.subscript
                output.font.name = font.family
                output.font.size = Pt(font.size_pt)
        else:
            output = paragraph.add_run(text)
            output.font.name = font.family
            output.font.size = Pt(font.size_pt)
            if heading:
                output.bold = heading.font.bold
                output.italic = heading.font.italic
            if block.runs:
                output.bold = (heading.font.bold if heading else False) or any(run.bold for run in block.runs)
                output.italic = (heading.font.italic if heading else False) or any(run.italic for run in block.runs)
                output.underline = any(run.underline for run in block.runs)
        if heading:
            paragraph.alignment = self._alignment_for_name(heading.alignment)
            if heading.space_before_pt is not None:
                paragraph.paragraph_format.space_before = Pt(heading.space_before_pt)
            if heading.space_after_pt is not None:
                paragraph.paragraph_format.space_after = Pt(heading.space_after_pt)
        else:
            paragraph.paragraph_format.line_spacing = style.line_spacing
            if role == "body_paragraph":
                paragraph.paragraph_format.first_line_indent = Cm(style.first_line_indent_cm)
                paragraph.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    @staticmethod
    def _heading_for_role(style: StyleSpec, role: str | None):
        level = {"chapter_heading": 1, "sub_heading_1": 2, "sub_heading_2": 3}.get(role)
        return next((heading for heading in style.headings if heading.level == level), None) if level else None

    @staticmethod
    def _alignment_for_name(name: str):
        return {
            "center": WD_ALIGN_PARAGRAPH.CENTER,
            "right": WD_ALIGN_PARAGRAPH.RIGHT,
            "justify": WD_ALIGN_PARAGRAPH.JUSTIFY,
        }.get(name, WD_ALIGN_PARAGRAPH.LEFT)

    @staticmethod
    def _style_for_role(role: str | None) -> str:
        return {
            "title": "Title",
            "chapter_heading": "Heading 1",
            "sub_heading_1": "Heading 2",
            "sub_heading_2": "Heading 3",
            "quote": "Quote",
            "bibliography_entry": "Bibliography",
        }.get(role or "", "Normal")

    @staticmethod
    def _replace_paragraph_text(paragraph, text: str) -> None:
        if paragraph.runs:
            paragraph.runs[0].text = text
            for run in paragraph.runs[1:]:
                run.text = ""
        else:
            paragraph.add_run(text)

    @staticmethod
    def _clear_body(document: Document) -> None:
        body = document._element.body
        for child in list(body):
            if child.tag.endswith("}sectPr"):
                continue
            body.remove(child)

    @staticmethod
    def _apply_page_style(document: Document, style: StyleSpec) -> None:
        for section in document.sections:
            section.page_width = Cm(style.page_width_cm)
            section.page_height = Cm(style.page_height_cm)
            section.top_margin = Cm(style.margins.top_cm)
            section.left_margin = Cm(style.margins.left_cm)
            section.bottom_margin = Cm(style.margins.bottom_cm)
            section.right_margin = Cm(style.margins.right_cm)
        normal = document.styles["Normal"]
        normal.font.name = style.normal_font.family
        normal.font.size = Pt(style.normal_font.size_pt)
        normal.paragraph_format.line_spacing = style.line_spacing
        normal.paragraph_format.first_line_indent = Cm(style.first_line_indent_cm)
        for heading in style.headings:
            word_style = document.styles[f"Heading {heading.level}"]
            word_style.font.name = heading.font.family
            word_style.font.size = Pt(heading.font.size_pt)
            word_style.font.bold = heading.font.bold
            word_style.font.italic = heading.font.italic

    @staticmethod
    def _apply_report_pagination(document: Document) -> None:
        for index, paragraph in enumerate(document.paragraphs):
            if paragraph.style and paragraph.style.name.startswith("Heading"):
                paragraph.paragraph_format.keep_with_next = True
                if paragraph.style.name == "Heading 1" and index > 0 and paragraph.text.strip().upper().startswith("BAB "):
                    paragraph.paragraph_format.page_break_before = True

    def _apply_thesis_section_breaks(self, document: Document) -> None:
        chapter_index = next((i for i, paragraph in enumerate(document.paragraphs) if paragraph.text.strip().upper().startswith("BAB I")), None)
        if chapter_index is None or chapter_index == 0:
            return
        paragraph = document.paragraphs[chapter_index]
        paragraph.paragraph_format.page_break_before = False
        first_section = document.sections[0]
        self._set_page_number_format(first_section, "lowerRoman", 1)
        section = document.add_section(WD_SECTION_START.NEW_PAGE)
        cloned_paragraph = next(
            candidate for candidate in document._element.body.p_lst
            if candidate is not paragraph._p and candidate.pPr is not None and candidate.pPr.sectPr is not None
        )
        cloned_sect_pr = cloned_paragraph.pPr.sectPr
        cloned_paragraph.pPr.remove(cloned_sect_pr)
        section.header.is_linked_to_previous = False
        section.footer.is_linked_to_previous = False
        self._set_page_number_format(section, "decimal", 1)
        cloned_paragraph.getparent().remove(cloned_paragraph)
        paragraph_before_chapter = document.paragraphs[chapter_index - 1]._p
        paragraph_before_chapter.get_or_add_pPr().append(cloned_sect_pr)

    @staticmethod
    def _set_page_number_format(section, format_code: str, start: int) -> None:
        sect_pr = section._sectPr
        pg_num_type = sect_pr.find(qn("w:pgNumType"))
        if pg_num_type is None:
            pg_num_type = OxmlElement("w:pgNumType")
            sect_pr.append(pg_num_type)
        pg_num_type.set(qn("w:fmt"), format_code)
        pg_num_type.set(qn("w:start"), str(start))
        footer = section.footer
        paragraph = footer.paragraphs[0]
        paragraph.clear()
        run = paragraph.add_run()
        begin = OxmlElement("w:fldChar")
        begin.set(qn("w:fldCharType"), "begin")
        instruction = OxmlElement("w:instrText")
        instruction.set(qn("xml:space"), "preserve")
        instruction.text = " PAGE "
        separate = OxmlElement("w:fldChar")
        separate.set(qn("w:fldCharType"), "separate")
        end = OxmlElement("w:fldChar")
        end.set(qn("w:fldCharType"), "end")
        run._r.extend((begin, instruction, separate, end))
