from __future__ import annotations

import hashlib
import io
import statistics
from collections import Counter
from collections import OrderedDict

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.shared import Cm, Pt

from app.config import Settings
from app.schemas.ir import DocumentIR
from app.schemas.style import FontSpec, HeadingSpec, MarginSpec, StyleSpec
from app.services.validation import validate_docx


_STYLE_CACHE: OrderedDict[tuple[str, str], StyleSpec] = OrderedDict()
_MAX_STYLE_CACHE = 32


class TemplateInspector:
    def __init__(self, settings: Settings | None = None):
        self.settings = settings or Settings()

    def inspect(self, data: bytes, source: str = "custom_upload", *, validated: bool = False) -> StyleSpec:
        if not validated:
            validate_docx(data, settings=self.settings, max_bytes=self.settings.max_template_bytes)
        key = (source, hashlib.sha256(data).hexdigest())
        cached = _STYLE_CACHE.get(key)
        if cached is not None:
            _STYLE_CACHE.move_to_end(key)
            return cached.model_copy(deep=True)
        style = self._inspect_document(Document(io.BytesIO(data)), source)
        _STYLE_CACHE[key] = style
        _STYLE_CACHE.move_to_end(key)
        if len(_STYLE_CACHE) > _MAX_STYLE_CACHE:
            _STYLE_CACHE.popitem(last=False)
        return style.model_copy(deep=True)

    def inspect_path(self, path: str, source: str = "preset") -> StyleSpec:
        return self.inspect(open(path, "rb").read(), source, validated=True)

    def auto_infer(self, document: DocumentIR) -> StyleSpec:
        if document.source_type != "docx":
            return StyleSpec(source="auto_infer")
        families: list[str] = []
        sizes: list[float] = []
        spacings: list[float] = []
        alignments: list[str] = []
        for block in document.blocks:
            for run in block.runs:
                if run.text.strip():
                    families.append(run.font_family or "Times New Roman")
                    sizes.append(run.font_size_pt or 12.0)
            if block.alignment:
                alignments.append(block.alignment)
            if block.line_spacing:
                spacings.append(block.line_spacing)
        if not spacings:
            spacings.append(1.15)
        return StyleSpec(
            source="auto_infer",
            normal_font=FontSpec(family=Counter(families).most_common(1)[0][0] if families else "Times New Roman", size_pt=statistics.mode(sizes) if sizes else 12.0),
            line_spacing=statistics.mode(spacings) if spacings else 1.15,
            alignment=Counter(alignments).most_common(1)[0][0] if alignments else "left",
        )

    def _inspect_document(self, document: Document, source: str) -> StyleSpec:
        section = document.sections[0]
        normal = document.styles["Normal"]
        normal_font = FontSpec(
            family=normal.font.name or "Times New Roman",
            size_pt=(normal.font.size.pt if normal.font.size else 12.0),
            bold=bool(normal.font.bold),
            italic=bool(normal.font.italic),
        )
        pf = normal.paragraph_format
        line_spacing = float(pf.line_spacing) if isinstance(pf.line_spacing, (int, float)) else 1.15
        indent = (pf.first_line_indent.cm if pf.first_line_indent else 0.0)
        headings = []
        for level in range(1, 4):
            style = document.styles[f"Heading {level}"]
            headings.append(HeadingSpec(
                level=level,
                name=style.name,
                font=FontSpec(family=style.font.name or normal_font.family, size_pt=style.font.size.pt if style.font.size else normal_font.size_pt, bold=bool(style.font.bold), italic=bool(style.font.italic)),
                alignment=self._alignment(style.paragraph_format.alignment),
                space_before_pt=style.paragraph_format.space_before.pt if style.paragraph_format.space_before else None,
                space_after_pt=style.paragraph_format.space_after.pt if style.paragraph_format.space_after else None,
            ))
        return StyleSpec(
            source=source,
            page_width_cm=round(section.page_width.cm, 2) if section.page_width else 21.0,
            page_height_cm=round(section.page_height.cm, 2) if section.page_height else 29.7,
            margins=MarginSpec(top_cm=round(section.top_margin.cm, 2), left_cm=round(section.left_margin.cm, 2), bottom_cm=round(section.bottom_margin.cm, 2), right_cm=round(section.right_margin.cm, 2)),
            normal_font=normal_font,
            line_spacing=round(line_spacing, 2),
            first_line_indent_cm=round(indent, 2),
            alignment=self._alignment(pf.alignment),
            headings=headings,
        )

    @staticmethod
    def _alignment(value: WD_ALIGN_PARAGRAPH | None) -> str:
        return {WD_ALIGN_PARAGRAPH.CENTER: "center", WD_ALIGN_PARAGRAPH.RIGHT: "right", WD_ALIGN_PARAGRAPH.JUSTIFY: "justify"}.get(value, "left")
