import React, { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { DraftInputPanel } from "@/components/DraftInputPanel";
import { ModeConfigBar } from "@/components/ModeConfigBar";
import type { DocumentType, Language, Mode, TemplateStyleOptions } from "@/types/api";

const modeProps = { mode: "format_and_typo" as Mode, documentType: "umum" as DocumentType, language: "auto" as Language, templateStyle: {} as TemplateStyleOptions, onModeChange: vi.fn(), onDocumentTypeChange: vi.fn(), onLanguageChange: vi.fn(), onTemplateStyleChange: vi.fn() };

describe("phase 2 input controls", () => {
  it("switches draft tabs and shows live text counts", async () => {
    const user = userEvent.setup();
    function DraftHarness() {
      const [text, setText] = useState("");
      return <DraftInputPanel file={null} rawText={text} onFileChange={vi.fn()} onRawTextChange={setText} />;
    }
    render(<DraftHarness />);
    await user.click(screen.getByRole("tab", { name: "Tempel Teks" }));
    const textarea = screen.getByLabelText("Teks draf");
    await user.type(textarea, "Satu dua");
    expect(screen.getByText("2 kata")).toBeInTheDocument();
    expect(screen.getByText(/8 \/ 150.000 karakter/)).toBeInTheDocument();
  });

  it("exposes native mode and select controls", async () => {
    const user = userEvent.setup();
    const onModeChange = vi.fn();
    render(<ModeConfigBar {...modeProps} onModeChange={onModeChange} />);
    await user.click(screen.getByRole("radio", { name: /Perbaiki Typo Saja/u }));
    expect(onModeChange).toHaveBeenCalledWith("typo_only");
    expect(screen.getByLabelText("Jenis dokumen")).toBeInTheDocument();
    expect(screen.getByLabelText("Bahasa pemeriksaan")).toBeInTheDocument();
  });

  it("shows bounded style controls and disables them for typo-only mode", async () => {
    const user = userEvent.setup();
    const onTemplateStyleChange = vi.fn();
    const { rerender } = render(<ModeConfigBar {...modeProps} onTemplateStyleChange={onTemplateStyleChange} />);
    const font = screen.getByLabelText("Jenis font");
    expect(font).toHaveValue("");
    expect(screen.getByLabelText("Ukuran font (pt)")).toHaveAttribute("min", "9");
    expect(screen.getByLabelText("Ukuran font (pt)")).toHaveAttribute("max", "18");
    await user.selectOptions(font, "Aptos");
    expect(onTemplateStyleChange).toHaveBeenCalledWith({ fontFamily: "Aptos" });
    rerender(<ModeConfigBar {...modeProps} mode="typo_only" />);
    expect(screen.getByLabelText("Jenis font")).toBeDisabled();
    expect(screen.getByText("Kontrol format tidak tersedia pada mode Perbaiki Typo Saja.")).toBeInTheDocument();
  });

  it.each(["Enter", " "]) ("opens draft file picker with %s", async (key) => {
    const user = userEvent.setup();
    const click = vi.spyOn(HTMLInputElement.prototype, "click");
    render(<DraftInputPanel file={null} rawText="" onFileChange={vi.fn()} onRawTextChange={vi.fn()} />);
    await user.click(screen.getByRole("tab", { name: "Unggah File" }));
    fireEvent.keyDown(screen.getByRole("button", { name: "Pilih file draf DOCX atau PDF" }), { key });
    expect(click).toHaveBeenCalledTimes(1);
    click.mockRestore();
  });
});
