import React, { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { DraftInputPanel } from "@/components/DraftInputPanel";
import { ModeConfigBar } from "@/components/ModeConfigBar";
import type { DocumentType, Language, Mode } from "@/types/api";

const modeProps = { mode: "format_and_typo" as Mode, documentType: "umum" as DocumentType, language: "auto" as Language, onModeChange: vi.fn(), onDocumentTypeChange: vi.fn(), onLanguageChange: vi.fn() };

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
