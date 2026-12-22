import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { Phase3Workspace } from "@/components/Phase3Workspace";
import type { JobStatusResponse } from "@/types/api";

vi.mock("docx-preview", () => ({ renderAsync: vi.fn().mockResolvedValue(undefined) }));

const completedJob: JobStatusResponse = {
  job_id: "job-1",
  status: "completed",
  progress_percent: 100,
  current_step: "Selesai",
  total_chunks: 1,
  completed_chunks: 1,
  style_applied: null,
  typo_check: "completed",
  formatting_summary: ["Font diseragamkan"],
  diff_items: [],
  download_ready: true,
  error_code: null,
  notes: [],
  expires_at: new Date(Date.now() + 900_000).toISOString(),
};

describe("Phase3Workspace", () => {
  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => "blob:test");
    URL.revokeObjectURL = vi.fn();
    HTMLAnchorElement.prototype.click = vi.fn();
  });

  it("switches mobile result tabs and reuses downloaded blob for download", async () => {
    const user = userEvent.setup();
    const onLoadBlob = vi.fn().mockResolvedValue(new Blob(["docx"]));
    render(<Phase3Workspace sourceText="Naskah contoh." job={completedJob} submitting={false} loadingBlob={false} blob={null} error={null} onLoadBlob={onLoadBlob} onDelete={vi.fn().mockResolvedValue(true)} />);
    await user.click(screen.getByRole("tab", { name: "Audit perubahan" }));
    expect(screen.getByRole("tab", { name: "Audit perubahan" })).toHaveAttribute("aria-selected", "true");
    await user.click(screen.getByRole("button", { name: "Tandai Perubahan" }));
    expect(screen.getByRole("tab", { name: "Pratinjau" })).toHaveAttribute("aria-selected", "true");
    await user.click(screen.getByRole("tab", { name: "Audit perubahan" }));
    await user.click(screen.getByRole("tab", { name: "Perubahan Format" }));
    expect(screen.getByText("Font diseragamkan")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Unduh .docx" }));
    expect(onLoadBlob).toHaveBeenCalledTimes(1);
    expect(URL.createObjectURL).toHaveBeenCalledWith(expect.any(Blob));
  });

  it("uses dynamic filename, corrected export_text, decision callbacks, preview focus, and reset", async () => {
    const user = userEvent.setup();
    const onDecisionChange = vi.fn().mockResolvedValue(true);
    const onReset = vi.fn();
    const createdBlobs: Blob[] = [];
    URL.createObjectURL = vi.fn((blob: Blob) => {
      createdBlobs.push(blob);
      return "blob:export";
    });
    const jobWithDiff: JobStatusResponse = {
      ...completedJob,
      output_filename: "TataNaskah_skripsi_bab1.docx",
      export_text: "Teks hasil koreksi final.",
      diff_items: [{ diff_id: "d-1", block_id: "b-1", language: "id", original: "Teks hasil korreksi final.", corrected: "Teks hasil koreksi final.", reason: "Ejaan baku" }],
      rejected_diff_ids: [],
    };

    render(
      <Phase3Workspace
        sourceText=""
        job={jobWithDiff}
        submitting={false}
        loadingBlob={false}
        blob={null}
        error={null}
        onLoadBlob={vi.fn().mockResolvedValue(new Blob(["docx"]))}
        onDecisionChange={onDecisionChange}
        onDelete={vi.fn().mockResolvedValue(true)}
        onReset={onReset}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Ekspor .txt" }));
    const exportedText = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsText(createdBlobs[0]);
    });
    expect(exportedText).toBe("Teks hasil koreksi final.");

    await user.click(screen.getByRole("button", { name: "Tolak" }));
    expect(onDecisionChange).toHaveBeenCalledWith("d-1", "rejected");

    await user.click(screen.getByRole("button", { name: "Lihat di pratinjau" }));
    expect(screen.getByRole("button", { name: "Tandai Perubahan" })).toHaveAttribute("aria-pressed", "true");

    await user.click(screen.getByRole("button", { name: "Proses Dokumen Baru" }));
    expect(onReset).toHaveBeenCalledTimes(1);
  });
});
