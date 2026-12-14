import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError, createJob, getHealth } from "@/lib/api-client";

describe("typed API client", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://backend.test/api/");
    vi.restoreAllMocks();
  });

  it("requests health from normalized API base URL", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ status: "ok", version: "0.1.0", ai_available: false }), { status: 200 })));
    await expect(getHealth()).resolves.toEqual({ status: "ok", version: "0.1.0", ai_available: false });
    expect(fetch).toHaveBeenCalledWith("http://backend.test/api/health", undefined);
  });

  it("submits optional template style fields and omits them for typo-only", async () => {
    const response = JSON.stringify({ job_id: "job-1", status: "queued", total_chunks: 0, expires_at: "" });
    const fetchMock = vi.fn().mockImplementation(() => Promise.resolve(new Response(response, { status: 202 })));
    vi.stubGlobal("fetch", fetchMock);
    const base = { rawText: "Isi", templateSource: "auto_infer" as const, mode: "format_only" as const, language: "auto" as const, documentType: "umum" as const };
    await createJob({ ...base, templateStyle: { fontFamily: "Georgia", fontSizePt: 14, lineSpacing: 1.5, marginTopCm: 2, marginRightCm: 2.5, marginBottomCm: 3, marginLeftCm: 4 } });
    const formattingBody = fetchMock.mock.calls[0][1]?.body as FormData;
    expect(Object.fromEntries(formattingBody.entries())).toMatchObject({ font_family: "Georgia", font_size_pt: "14", line_spacing: "1.5", margin_top_cm: "2", margin_right_cm: "2.5", margin_bottom_cm: "3", margin_left_cm: "4" });
    await createJob({ ...base, mode: "typo_only", templateStyle: { fontFamily: "Arial" } });
    const typoBody = fetchMock.mock.calls[1][1]?.body as FormData;
    expect(typoBody.has("font_family")).toBe(false);
  });

  it("preserves the backend error contract", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: { code: "INVALID_FILE_TYPE", message: "Format file tidak didukung.", fields: { draft_file: "Hanya menerima .docx atau .pdf" }, request_id: "req_123" } }), { status: 400 })));
    await expect(getHealth()).rejects.toMatchObject({ status: 400, code: "INVALID_FILE_TYPE", requestId: "req_123" });
  });
});
