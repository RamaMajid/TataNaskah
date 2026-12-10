from typing import Literal

from pydantic import BaseModel, Field


class InlineRun(BaseModel):
    text: str
    bold: bool = False
    italic: bool = False
    underline: bool = False
    superscript: bool = False
    subscript: bool = False
    font_family: str | None = None
    font_size_pt: float | None = None


class Block(BaseModel):
    block_id: str
    text: str = ""
    block_type: Literal["paragraph", "table"] = "paragraph"
    style_name: str | None = None
    semantic_role: str | None = None
    runs: list[InlineRun] = Field(default_factory=list)
    rows: list[list[str]] = Field(default_factory=list)
    line_spacing: float | None = None
    alignment: str | None = None
    first_line_indent_cm: float | None = None


class DocumentIR(BaseModel):
    source_type: Literal["docx", "pdf", "text"]
    blocks: list[Block]
    metadata: dict[str, str | int | float | bool] = Field(default_factory=dict)

    @property
    def text(self) -> str:
        return "\n\n".join(block.text for block in self.blocks if block.text)
