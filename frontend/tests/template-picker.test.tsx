import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { TemplatePicker } from "@/components/TemplatePicker";
import type { StyleSpec, TemplateSource } from "@/types/api";

const api = vi.hoisted(() => ({ getPresets: vi.fn(), inspectTemplate: vi.fn() }));
vi.mock("@/lib/api-client", () => api);

const style: StyleSpec = { source: "preset", page_width_cm: 21, page_height_cm: 29.7, margins: { top_cm: 4, left_cm: 4, bottom_cm: 3, right_cm: 3 }, normal_font: { family: "Times New Roman", size_pt: 12, bold: false, italic: false }, line_spacing: 1.5, first_line_indent_cm: 1, alignment: "left", headings: [] };
const presets = [{ id: "skripsi_id_standard", name: "Skripsi Standar Indonesia", category: "skripsi", language: "id", summary: style }];

function renderPicker(source: TemplateSource = "auto_infer") {
  function Harness() {
    const [current, setCurrent] = React.useState(source);
    return <TemplatePicker source={current} customFile={null} presetId={current === "preset" ? "skripsi_id_standard" : ""} onSourceChange={setCurrent} onCustomFileChange={vi.fn()} onPresetChange={vi.fn()} />;
  }
  return render(<Harness />);
}

describe("TemplatePicker", () => {
  it("loads preset styles and shows StyleBadgeCard", async () => {
    api.getPresets.mockResolvedValue(presets);
    renderPicker();
    await userEvent.click(screen.getByRole("radio", { name: /Pilih preset bawaan/u }));
    await waitFor(() => expect(screen.getByLabelText("Ringkasan preset")).toBeInTheDocument());
    expect(screen.getByText("Times New Roman, 12pt")).toBeInTheDocument();
  });

  it("switches to auto-infer explanation", async () => {
    api.getPresets.mockResolvedValue([]);
    const onSourceChange = vi.fn();
    render(<TemplatePicker source="preset" customFile={null} presetId="" onSourceChange={onSourceChange} onCustomFileChange={vi.fn()} onPresetChange={vi.fn()} />);
    await userEvent.click(screen.getByRole("radio", { name: /Tanpa template/u }));
    expect(onSourceChange).toHaveBeenCalledWith("auto_infer");
  });

  it.each(["Enter", " "]) ("opens template picker with %s", async (key) => {
    api.getPresets.mockResolvedValue([]);
    const click = vi.spyOn(HTMLInputElement.prototype, "click");
    render(<TemplatePicker source="custom_upload" customFile={null} presetId="" onSourceChange={vi.fn()} onCustomFileChange={vi.fn()} onPresetChange={vi.fn()} />);
    await waitFor(() => expect(api.getPresets).toHaveBeenCalled());
    fireEvent.keyDown(screen.getByRole("button", { name: "Pilih template DOCX" }), { key });
    expect(click).toHaveBeenCalledTimes(1);
    click.mockRestore();
  });
});
