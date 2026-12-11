import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { DocxPreviewPane } from "@/components/DocxPreviewPane";
import { JobProgressView } from "@/components/JobProgressView";
import type { JobStatusResponse } from "@/types/api";

const renderAsync = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
vi.mock("docx-preview", () => ({ renderAsync }));

const job = (status: JobStatusResponse["status"]): JobStatusResponse => ({ job_id: "job-1", status, progress_percent: status === "failed" ? 40 : 75, current_step: status === "failed" ? "Gagal" : "Memeriksa isi dokumen", total_chunks: 4, completed_chunks: 3, style_applied: null, formatting_summary: [], diff_items: [], download_ready: false, error_code: status === "failed" ? "AI_UNAVAILABLE" : null, notes: [], expires_at: new Date(Date.now() + 900000).toISOString() });

describe("phase 3 progress and preview", () => {
  it("shows failed job state and error code", () => {
    render(<JobProgressView job={job("failed")} submitting={false} error={null} />);
    expect(screen.getByText("Perlu perhatian")).toBeInTheDocument();
    expect(screen.getByText("Kode: AI_UNAVAILABLE")).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "40");
  });

  it("shows an active spinner and remaining-time estimate while processing", () => {
    render(<JobProgressView job={job("processing_ai")} submitting={false} error={null} estimatedSeconds={20} />);

    expect(screen.getByRole("progressbar", { name: "Pemrosesan sedang berlangsung" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Estimasi sisa waktu: sekitar 20 detik");
  });

  it("renders a Blob and changes zoom without leaking the preview container", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<DocxPreviewPane blob={new Blob(["docx"], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" })} loading={false} />);
    await waitFor(() => expect(renderAsync).toHaveBeenCalledTimes(1));
    await user.click(screen.getByRole("button", { name: "125%" }));
    expect(screen.getByRole("button", { name: "125%" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Pas layar" })).toBeInTheDocument();
    unmount();
    expect(document.querySelector(".docx-preview-container")?.childElementCount ?? 0).toBe(0);
  });
});
