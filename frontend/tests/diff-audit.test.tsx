import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { DiffAuditPanel } from "@/components/DiffAuditPanel";
import type { DiffItem } from "@/types/api";

const diff: DiffItem = { diff_id: "d-1", block_id: "b-4", language: "id", original: "mengunakan", corrected: "menggunakan", reason: "Ejaan baku KBBI" };

describe("DiffAuditPanel", () => {
  it("opens format audit when no typo changes exist", async () => {
    const user = userEvent.setup();
    render(<DiffAuditPanel diffItems={[]} formattingSummary={["Font diseragamkan"]} typoCheck="completed" />);
    expect(screen.getByRole("tab", { name: "Perubahan Format" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("Font diseragamkan")).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: /Koreksi Typo/ }));
    expect(screen.getByText("Tidak ada typo terdeteksi. Teks penulis tetap utuh.")).toBeInTheDocument();
  });

  it("renders typo changes and filters them by search", async () => {
    const user = userEvent.setup();
    render(<DiffAuditPanel diffItems={[diff]} formattingSummary={["Menyeragamkan font isi"]} />);
    expect(screen.getByText("mengunakan")).toBeInTheDocument();
    expect(screen.getByText("menggunakan")).toBeInTheDocument();
    expect(screen.getByText("ID")).toBeInTheDocument();

    await user.type(screen.getByRole("searchbox", { name: "Cari perubahan" }), "tidak ada");
    expect(screen.getByText("Belum ada koreksi yang cocok.")).toBeInTheDocument();
  });

  it("switches to formatting summary", async () => {
    const user = userEvent.setup();
    render(<DiffAuditPanel diffItems={[]} formattingSummary={["Menyeragamkan font isi"]} />);
    const formatTab = screen.getByRole("tab", { name: "Perubahan Format" });
    expect(formatTab).toHaveAttribute("aria-controls", "audit-panel-format");
    await user.click(formatTab);
    const panel = document.getElementById("audit-panel-format");
    expect(panel).toHaveAttribute("role", "tabpanel");
    expect(panel).toHaveAttribute("aria-labelledby", "audit-tab-format");
    expect(screen.getByText("Menyeragamkan font isi")).toBeInTheDocument();
  });
});
