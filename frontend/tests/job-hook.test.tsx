import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useFormatJob } from "@/hooks/use-format-job";
import type { JobStatusResponse } from "@/types/api";

const api = vi.hoisted(() => ({ createJob: vi.fn(), getJob: vi.fn(), applyJobDecisions: vi.fn(), downloadJob: vi.fn(), deleteJob: vi.fn() }));
vi.mock("@/lib/api-client", () => api);

const status = (value: JobStatusResponse["status"]): JobStatusResponse => ({ job_id: "job-1", status: value, progress_percent: value === "completed" ? 100 : 40, current_step: value, total_chunks: 2, completed_chunks: value === "completed" ? 2 : 0, style_applied: null, formatting_summary: [], diff_items: [], rejected_diff_ids: [], download_ready: value === "completed", error_code: null, notes: [], expires_at: new Date(Date.now() + 900000).toISOString() });

describe("format job hook", () => {
  beforeEach(() => { vi.useRealTimers(); vi.clearAllMocks(); api.createJob.mockResolvedValue({ job_id: "job-1", status: "queued", total_chunks: 2, expires_at: status("queued").expires_at }); api.getJob.mockResolvedValue(status("completed")); api.applyJobDecisions.mockResolvedValue({ ...status("completed"), rejected_diff_ids: ["d-1"] }); api.downloadJob.mockResolvedValue(new Blob(["docx"])); api.deleteJob.mockResolvedValue(undefined); });

  it("surfaces failed polling state", async () => {
    api.getJob.mockResolvedValue(status("failed"));
    const { result } = renderHook(() => useFormatJob());
    await act(async () => { await result.current.submit({ mode: "format_only", templateSource: "auto_infer", language: "auto", documentType: "umum", rawText: "Isi" }); });
    await waitFor(() => expect(result.current.job?.status).toBe("failed"));
    expect(result.current.job?.error_code).toBeNull();
  });

  it("polls queued work until completion and reuses downloaded blob", async () => {
    const { result } = renderHook(() => useFormatJob());
    await act(async () => { await result.current.submit({ mode: "format_only", templateSource: "auto_infer", language: "auto", documentType: "umum", rawText: "Isi" }); });
    await waitFor(() => expect(result.current.job?.status).toBe("completed"));
    await act(async () => { await result.current.loadBlob(); await result.current.loadBlob(); });
    expect(api.downloadJob).toHaveBeenCalledTimes(1);
    expect(api.downloadJob).toHaveBeenCalledWith("job-1", { consume: false });
  });

  it("rebuilds output when applying audit decisions and supports reset", async () => {
    const { result } = renderHook(() => useFormatJob());
    await act(async () => { await result.current.submit({ mode: "format_and_typo", templateSource: "auto_infer", language: "id", documentType: "umum", rawText: "Isi" }); });
    await waitFor(() => expect(result.current.job?.status).toBe("completed"));
    await waitFor(() => expect(api.downloadJob).toHaveBeenCalledTimes(1));

    await act(async () => { await result.current.updateDecision("d-1", "rejected"); });
    expect(api.applyJobDecisions).toHaveBeenCalledWith("job-1", { "d-1": "rejected" });
    expect(result.current.job?.rejected_diff_ids).toEqual(["d-1"]);
    expect(api.downloadJob).toHaveBeenCalledTimes(2);

    act(() => { result.current.reset(); });
    expect(result.current.job).toBeNull();
    expect(result.current.blob).toBeNull();
  });
});
