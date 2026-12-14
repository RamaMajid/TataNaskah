import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DocxPreviewPane } from "@/components/DocxPreviewPane";
import { JobProgressView } from "@/components/JobProgressView";
import type { JobStatusResponse } from "@/types/api";

const renderAsync = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
vi.mock("docx-preview", () => ({ renderAsync }));

afterEach(() => {
  vi.restoreAllMocks();
});

beforeEach(() => {
  // jsdom has no layout: each character occupies 10px, each page holds 100px.
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    const height = this.matches("section.docx") ? 100 : (this.textContent?.length ?? 0) * 10;
    const siblings = this.parentElement ? Array.from(this.parentElement.children) : [];
    const top = this.matches("p") ? siblings.slice(0, siblings.indexOf(this)).reduce((sum, node) => sum + (node.textContent?.length ?? 0) * 10, 0) : 0;
    return { x: 0, y: top, top, bottom: top + height, left: 0, right: 80, width: 80, height, toJSON: () => ({}) };
  });
  renderAsync.mockImplementation(async (_blob, container: HTMLElement) => {
    const wrapper = document.createElement("div");
    wrapper.className = "docx-wrapper";
    wrapper.innerHTML = '<section class="docx" style="min-height:100px"><article><p>first</p><p>second</p><p><strong>third paragraph longer than page</strong></p></article></section><section class="docx" style="min-height:100px"><article><p>last</p></article></section>';
    container.append(wrapper);
  });
});

const job = (status: JobStatusResponse["status"]): JobStatusResponse => ({ job_id: "job-1", status, progress_percent: status === "failed" ? 40 : 75, current_step: status === "failed" ? "Gagal" : "Memeriksa isi dokumen", total_chunks: 4, completed_chunks: 3, style_applied: null, formatting_summary: [], diff_items: [], download_ready: false, error_code: status === "failed" ? "AI_UNAVAILABLE" : null, notes: [], expires_at: new Date(Date.now() + 900000).toISOString() });

describe("phase 3 progress and preview", () => {
  it("shows failed job state and error code", () => {
    render(<JobProgressView job={job("failed")} submitting={false} error={null} />);
    expect(screen.getByText("Perlu perhatian")).toBeInTheDocument();
    expect(screen.getByText("Kode: AI_UNAVAILABLE")).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "40");
  });

  it("shows a static processing illustration and remaining-time estimate while processing", () => {
    render(<JobProgressView job={job("processing_ai")} submitting={false} error={null} estimatedSeconds={20} />);

    expect(screen.getByRole("progressbar", { name: "Progres pemrosesan" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Estimasi sisa waktu: sekitar 20 detik");
    expect(screen.queryByRole("button", { name: "Jeda animasi" })).not.toBeInTheDocument();
    expect(document.querySelector(".loading-spinner")).not.toBeInTheDocument();
  });

  it("tells the user it is submitting before the first job exists", () => {
    render(<JobProgressView job={null} submitting error={null} />);

    expect(screen.getByRole("heading", { name: "Mengirim dokumen" })).toBeInTheDocument();
    expect(screen.getByText("Menunggu konfirmasi dari server.")).toBeInTheDocument();
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
  });

  it("keeps the completed state static without a motion control", () => {
    render(<JobProgressView job={job("completed")} submitting={false} error={null} />);
    expect(screen.queryByRole("button", { name: "Jeda animasi" })).not.toBeInTheDocument();
  });

  it("renders a Blob and changes zoom without leaking the preview container", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<DocxPreviewPane blob={new Blob(["docx"], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" })} loading={false} />);
    await waitFor(() => expect(renderAsync).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(document.querySelectorAll(".docx-wrapper > section.docx").length).toBeGreaterThan(2));
    const articles = Array.from(document.querySelectorAll(".docx-wrapper > section.docx article"));
    expect(articles.map((article) => article.textContent).join("")).toBe("firstsecondthird paragraph longer than pagelast");
    expect(articles.at(-1)).toHaveTextContent("last");
    await user.click(screen.getByRole("button", { name: "125%" }));
    expect(screen.getByRole("button", { name: "125%" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Pas layar" })).toBeInTheDocument();
    unmount();
    expect(document.querySelector(".docx-preview-container")?.childElementCount ?? 0).toBe(0);
  });
});
