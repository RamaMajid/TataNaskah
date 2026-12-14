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
});
