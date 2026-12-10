import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError, getHealth } from "@/lib/api-client";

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

  it("preserves the backend error contract", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: { code: "INVALID_FILE_TYPE", message: "Format file tidak didukung.", fields: { draft_file: "Hanya menerima .docx atau .pdf" }, request_id: "req_123" } }), { status: 400 })));
    await expect(getHealth()).rejects.toMatchObject({ status: 400, code: "INVALID_FILE_TYPE", requestId: "req_123" });
  });
});
