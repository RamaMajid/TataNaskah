from pydantic import BaseModel, Field


class MarginSpec(BaseModel):
    top_cm: float = 2.54
    left_cm: float = 2.54
    bottom_cm: float = 2.54
    right_cm: float = 2.54


class FontSpec(BaseModel):
    family: str = "Times New Roman"
    size_pt: float = 12.0
    bold: bool = False
    italic: bool = False


class HeadingSpec(BaseModel):
    level: int
    name: str
    font: FontSpec = Field(default_factory=FontSpec)
    alignment: str = "left"
    space_before_pt: float | None = None
    space_after_pt: float | None = None


class StyleSpec(BaseModel):
    source: str
    page_width_cm: float = 21.0
    page_height_cm: float = 29.7
    margins: MarginSpec = Field(default_factory=MarginSpec)
    normal_font: FontSpec = Field(default_factory=FontSpec)
    line_spacing: float = 1.15
    first_line_indent_cm: float = 0.0
    alignment: str = "left"
    headings: list[HeadingSpec] = Field(default_factory=list)

    @property
    def margins_cm(self) -> dict[str, float]:
        return {
            "top": self.margins.top_cm,
            "left": self.margins.left_cm,
            "bottom": self.margins.bottom_cm,
            "right": self.margins.right_cm,
        }
