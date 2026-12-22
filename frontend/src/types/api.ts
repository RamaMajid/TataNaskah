export type JobStatus =
  | "queued"
  | "extracting"
  | "inspecting_template"
  | "processing_ai"
  | "building_docx"
  | "completed"
  | "failed"
  | "expired";

export type Mode = "format_only" | "typo_only" | "format_and_typo";
export type TemplateSource = "custom_upload" | "preset" | "auto_infer";
export type Language = "auto" | "id" | "en" | "mixed";
export type DocumentType = "skripsi" | "jurnal" | "umum";
export type DiffLanguage = "id" | "en" | "mixed" | "unknown";
export type TypoCheckStatus = "completed" | "not_requested" | "incomplete";
export type JobDecisionAction = "accepted" | "rejected";
export const TEMPLATE_FONT_FAMILIES = ["Times New Roman", "Arial", "Calibri", "Aptos", "Garamond", "Georgia", "Cambria"] as const;
export type TemplateFontFamily = (typeof TEMPLATE_FONT_FAMILIES)[number];

export interface TemplateStyleOptions {
  fontFamily?: TemplateFontFamily;
  fontSizePt?: number;
  lineSpacing?: number;
  marginTopCm?: number;
  marginRightCm?: number;
  marginBottomCm?: number;
  marginLeftCm?: number;
}

export interface MarginSpec {
  top_cm: number;
  left_cm: number;
  bottom_cm: number;
  right_cm: number;
}

export interface FontSpec {
  family: string;
  size_pt: number;
  bold: boolean;
  italic: boolean;
}

export interface HeadingSpec {
  level: number;
  name: string;
  font: FontSpec;
  alignment: string;
  space_before_pt: number | null;
  space_after_pt: number | null;
}

export interface StyleSpec {
  source: string;
  page_width_cm: number;
  page_height_cm: number;
  margins: MarginSpec;
  normal_font: FontSpec;
  line_spacing: number;
  first_line_indent_cm: number;
  alignment: string;
  headings: HeadingSpec[];
}

export interface PresetSummary {
  id: string;
  name: string;
  category: string;
  language: string;
  summary: StyleSpec;
}

export interface JobCreateResponse {
  job_id: string;
  status: "queued";
  total_chunks: number;
  expires_at: string;
}

export interface DiffItem {
  diff_id: string;
  block_id: string;
  language: DiffLanguage;
  original: string;
  corrected: string;
  reason: string;
}

export interface JobStatusResponse {
  job_id: string;
  status: JobStatus;
  progress_percent: number;
  current_step: string;
  total_chunks: number;
  completed_chunks: number;
  style_applied: StyleSpec | null;
  typo_check?: TypoCheckStatus | null;
  formatting_summary: string[];
  diff_items: DiffItem[];
  rejected_diff_ids?: string[];
  output_filename?: string | null;
  export_text?: string | null;
  download_ready: boolean;
  error_code: string | null;
  notes: string[];
  expires_at: string;
}

export interface HealthResponse {
  status: string;
  version: string;
  ai_available: boolean;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    fields: Record<string, string>;
    request_id: string;
  };
}

export interface CreateJobInput {
  draftFile?: File;
  rawText?: string;
  mode: Mode;
  templateSource: TemplateSource;
  templateFile?: File;
  presetId?: string;
  language: Language;
  documentType: DocumentType;
  templateStyle?: TemplateStyleOptions;
}
