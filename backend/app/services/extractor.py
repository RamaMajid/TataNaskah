from __future__ import annotations

import io
import re

import pymupdf as fitz
from docx import Document
from docx.oxml.table import CT_Tbl
from docx.oxml.text.paragraph import CT_P
from docx.table import Table
from docx.text.paragraph import Paragraph

from app.config import Settings
from app.schemas.ir import Block, DocumentIR, InlineRun
from app.services.validation import validate_docx, validate_pdf, validate_raw_text


class ExtractionError(ValueError):
    pass


_CHAPTER_HEADINGS = {
    "PENDAHULUAN",
    "TINJAUAN PUSTAKA",
    "LANDASAN TEORI",
    "METODOLOGI",
    "METODE PENELITIAN",
    "HASIL DAN PEMBAHASAN",
    "PEMBAHASAN",
    "KESIMPULAN",
    "KESIMPULAN DAN SARAN",
    "PENUTUP",
    "INTRODUCTION",
    "LITERATURE REVIEW",
    "RELATED WORK",
    "METHODOLOGY",
    "METHODS",
    "RESULTS",
    "RESULTS AND DISCUSSION",
    "DISCUSSION",
    "CONCLUSION",
    "CONCLUSIONS",
}


class DocumentExtractor:
    def __init__(self, settings: Settings | None = None):
        self.settings = settings or Settings()

    def from_docx(self, data: bytes, *, validated: bool = False) -> DocumentIR:
        try:
            if not validated:
                validate_docx(data, settings=self.settings, max_bytes=self.settings.max_draft_bytes)
            document = Document(io.BytesIO(data))
        except (ValueError, Exception) as exc:
            if isinstance(exc, ValueError):
                raise ExtractionError(str(exc)) from exc
            raise ExtractionError("INVALID_FILE_TYPE") from exc

        blocks: list[Block] = []
        index = 0
        paragraph_count = 0
        table_count = 0

        for child in document.element.body.iterchildren():
            if isinstance(child, CT_P):
                paragraph = Paragraph(child, document)
                paragraph_count += 1
                if not paragraph.text.strip() and not paragraph.runs:
                    continue
                index += 1
                runs = [
                    InlineRun(
                        text=run.text,
                        bold=bool(run.bold),
                        italic=bool(run.italic),
                        underline=bool(run.underline),
                        superscript=run.font.superscript is True,
                        subscript=run.font.subscript is True,
                        font_family=run.font.name,
                        font_size_pt=run.font.size.pt if run.font.size else None,
                    )
                    for run in paragraph.runs
                ]
                paragraph_format = paragraph.paragraph_format
                alignment = {1: "center", 2: "right", 3: "justify"}.get(paragraph.alignment, "left")
                style_name = paragraph.style.name if paragraph.style else None
                blocks.append(
                    Block(
                        block_id=f"b-{index}",
                        text=paragraph.text,
                        style_name=style_name,
                        semantic_role=self.detect_role(paragraph.text, style_name),
                        runs=runs,
                        line_spacing=float(paragraph_format.line_spacing) if isinstance(paragraph_format.line_spacing, (int, float)) else None,
                        alignment=alignment,
                        first_line_indent_cm=paragraph_format.first_line_indent.cm if paragraph_format.first_line_indent else None,
                    )
                )
            elif isinstance(child, CT_Tbl):
                table = Table(child, document)
                table_count += 1
                index += 1
                rows = [[cell.text for cell in row.cells] for row in table.rows]
                blocks.append(
                    Block(
                        block_id=f"b-{index}",
                        block_type="table",
                        rows=rows,
                        text="\n".join(" | ".join(row) for row in rows),
                    )
                )

        return DocumentIR(
            source_type="docx",
            blocks=blocks,
            metadata={"paragraph_count": paragraph_count, "table_count": table_count},
        )

    def from_pdf(self, data: bytes, *, validated: bool = False) -> DocumentIR:
        try:
            if not validated:
                validate_pdf(data, max_bytes=self.settings.max_draft_bytes)
            pdf = fitz.open(stream=data, filetype="pdf")
        except (ValueError, fitz.FileDataError) as exc:
            raise ExtractionError(str(exc) if isinstance(exc, ValueError) else "INVALID_FILE_TYPE") from exc
        if pdf.page_count > self.settings.max_pdf_pages:
            raise ExtractionError("PDF_TOO_MANY_PAGES")

        blocks: list[Block] = []
        for page in pdf:
            page_blocks = page.get_text("blocks")
            for raw in page_blocks:
                text = raw[4].strip()
                if not text:
                    continue
                text = self._merge_pdf_lines(text)
                blocks.append(Block(block_id=f"b-{len(blocks) + 1}", text=text, semantic_role=self.detect_role(text)))
        if not blocks:
            raise ExtractionError("EMPTY_OR_SCANNED_PDF")
        return DocumentIR(source_type="pdf", blocks=blocks, metadata={"page_count": pdf.page_count})

    def from_text(self, text: str, *, validated: bool = False) -> DocumentIR:
        try:
            if not validated:
                validate_raw_text(text, max_chars=self.settings.max_raw_text_chars)
        except ValueError as exc:
            raise ExtractionError(str(exc)) from exc
        blocks: list[Block] = []
        for index, part in enumerate(re.split(r"\n\s*\n+", text.strip()), start=1):
            value = re.sub(r"[ \t]+", " ", part.strip())
            if not value:
                continue
            blocks.append(Block(block_id=f"b-{index}", text=value, semantic_role=self.detect_role(value)))
        return DocumentIR(source_type="text", blocks=blocks)

    @staticmethod
    def detect_role(text: str, style_name: str | None = None) -> str | None:
        stripped = text.strip()
        normalized = stripped.upper()
        style = (style_name or "").lower()
        if style == "title":
            return "title"
        if "quote" in style:
            return "quote"
        if "heading 1" in style or re.match(r"^(?:BAB|CHAPTER)\s+[IVXLCDM0-9]+", normalized) or normalized in _CHAPTER_HEADINGS:
            return "chapter_heading"
        if "heading 2" in style or re.match(r"^\d+\.\d+(?:\.\d+){0,2}\s+", stripped):
            return "sub_heading_1"
        if "heading 3" in style or re.match(r"^\d+\.\d+\.\d+\.\d+\s+", stripped):
            return "sub_heading_2"
        if normalized in {"ABSTRACT", "ABSTRAK"}:
            return "abstract_en" if normalized == "ABSTRACT" else "abstract_id"
        if normalized in {"DAFTAR PUSTAKA", "REFERENCES", "BIBLIOGRAPHY"}:
            return "bibliography_entry"
        if normalized.startswith("KATA KUNCI") or normalized.startswith("KEYWORDS"):
            return "keywords"
        if re.match(r"^(?:TABEL|TABLE)\s+\d+", normalized):
            return "table_caption"
        if re.match(r"^(?:GAMBAR|FIGURE|FIG\.)\s+\d+", normalized):
            return "figure_caption"
        return "body_paragraph"

    @staticmethod
    def _merge_pdf_lines(text: str) -> str:
        lines = [line.strip() for line in text.splitlines() if line.strip()]
        if not lines:
            return ""
        result = lines[0]
        for line in lines[1:]:
            if result.endswith("-") and line and line[0].islower():
                result = result[:-1] + line
            elif result.endswith((".", ":", ";", "?", "!")):
                result += " " + line
            else:
                result += " " + line
        return result
