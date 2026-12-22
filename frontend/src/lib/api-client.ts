import type {
  ApiErrorBody,
  CreateJobInput,
  HealthResponse,
  JobCreateResponse,
  JobDecisionAction,
  JobStatusResponse,
  PresetSummary,
  StyleSpec,
} from "@/types/api";

const DEFAULT_API_BASE_URL = "http://localhost:8000/api";

export class ApiError extends Error {
  readonly code: string;
  readonly fields: Record<string, string>;
  readonly requestId: string;
  readonly status: number;

  constructor(status: number, body: ApiErrorBody | undefined) {
    super(body?.error.message ?? "Permintaan tidak dapat diproses.");
    this.name = "ApiError";
    this.status = status;
    this.code = body?.error.code ?? "HTTP_ERROR";
    this.fields = body?.error.fields ?? {};
    this.requestId = body?.error.request_id ?? "";
  }
}

export function apiBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_API_BASE_URL || DEFAULT_API_BASE_URL).replace(/\/$/u, "");
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${apiBaseUrl()}${path}`, init);
  if (!response.ok) {
    let body: ApiErrorBody | undefined;
    try {
      body = (await response.json()) as ApiErrorBody;
    } catch {
      body = undefined;
    }
    throw new ApiError(response.status, body);
  }
  return (await response.json()) as T;
}

export function getHealth(): Promise<HealthResponse> {
  return request<HealthResponse>("/health");
}

export function getPresets(): Promise<PresetSummary[]> {
  return request<PresetSummary[]>("/templates/presets");
}

export function inspectTemplate(file: File): Promise<StyleSpec> {
  const body = new FormData();
  body.append("template_file", file);
  return request<StyleSpec>("/templates/inspect", { method: "POST", body });
}

export function createJob(input: CreateJobInput): Promise<JobCreateResponse> {
  const body = new FormData();
  if (input.draftFile) body.append("draft_file", input.draftFile);
  if (input.rawText !== undefined) body.append("raw_text", input.rawText);
  if (input.templateFile) body.append("template_file", input.templateFile);
  if (input.presetId) body.append("preset_id", input.presetId);
  body.append("mode", input.mode);
  body.append("template_source", input.templateSource);
  body.append("language", input.language);
  body.append("document_type", input.documentType);
  if (input.mode !== "typo_only" && input.templateStyle) {
    const fields = {
      font_family: input.templateStyle.fontFamily,
      font_size_pt: input.templateStyle.fontSizePt,
      line_spacing: input.templateStyle.lineSpacing,
      margin_top_cm: input.templateStyle.marginTopCm,
      margin_right_cm: input.templateStyle.marginRightCm,
      margin_bottom_cm: input.templateStyle.marginBottomCm,
      margin_left_cm: input.templateStyle.marginLeftCm,
    };
    Object.entries(fields).forEach(([key, value]) => {
      if (value !== undefined) body.append(key, String(value));
    });
  }
  return request<JobCreateResponse>("/jobs", { method: "POST", body });
}

export function getJob(jobId: string): Promise<JobStatusResponse> {
  return request<JobStatusResponse>(`/jobs/${encodeURIComponent(jobId)}`);
}

export function applyJobDecisions(
  jobId: string,
  decisions: Record<string, JobDecisionAction>,
): Promise<JobStatusResponse> {
  return request<JobStatusResponse>(`/jobs/${encodeURIComponent(jobId)}/decisions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ decisions }),
  });
}

export function downloadJob(jobId: string, options?: { consume?: boolean }): Promise<Blob> {
  const query = options?.consume === false ? "?consume=false" : "";
  return fetch(`${apiBaseUrl()}/jobs/${encodeURIComponent(jobId)}/download${query}`).then(async (response) => {
    if (!response.ok) {
      let body: ApiErrorBody | undefined;
      try {
        body = (await response.json()) as ApiErrorBody;
      } catch {
        body = undefined;
      }
      throw new ApiError(response.status, body);
    }
    return response.blob();
  });
}

export async function deleteJob(jobId: string): Promise<void> {
  const response = await fetch(`${apiBaseUrl()}/jobs/${encodeURIComponent(jobId)}`, { method: "DELETE" });
  if (!response.ok) {
    let body: ApiErrorBody | undefined;
    try {
      body = (await response.json()) as ApiErrorBody;
    } catch {
      body = undefined;
    }
    throw new ApiError(response.status, body);
  }
}
