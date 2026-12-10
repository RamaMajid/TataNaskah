from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


SemanticRole = Literal[
    "title", "author_meta", "abstract_id", "abstract_en", "keywords",
    "chapter_heading", "sub_heading_1", "sub_heading_2", "body_paragraph",
    "list_item", "quote", "table_caption", "figure_caption", "bibliography_entry",
]


class BlockDecision(BaseModel):
    model_config = ConfigDict(extra="forbid")

    block_id: str
    semantic_role: SemanticRole
    has_typo: bool = False
    corrected_text: str | None = None
    correction_notes: list[str] = Field(default_factory=list)


class ChunkDecision(BaseModel):
    model_config = ConfigDict(extra="forbid")

    decisions: list[BlockDecision] = Field(default_factory=list)


class DiffItem(BaseModel):
    diff_id: str
    block_id: str
    language: Literal["id", "en", "mixed", "unknown"]
    original: str
    corrected: str
    reason: str
