export const MAX_DRAFT_BYTES = 15 * 1024 * 1024;
export const MAX_TEMPLATE_BYTES = 10 * 1024 * 1024;
export const MAX_RAW_TEXT_CHARS = 150_000;

export type ValidationCode =
  | "FILE_REQUIRED"
  | "INVALID_FILE_TYPE"
  | "FILE_TOO_LARGE"
  | "TEXT_TOO_LARGE"
  | "EMPTY_TEXT";

export interface ValidationResult {
  valid: boolean;
  code?: ValidationCode;
  message?: string;
}

const extensionOf = (name: string) => name.slice(name.lastIndexOf(".")).toLowerCase();

export function validateDraftFile(file: File | null | undefined): ValidationResult {
  if (!file) return { valid: false, code: "FILE_REQUIRED", message: "Pilih file draf terlebih dahulu." };
  const extension = extensionOf(file.name);
  if (extension !== ".docx" && extension !== ".pdf") {
    return { valid: false, code: "INVALID_FILE_TYPE", message: "Draf hanya menerima file .docx atau .pdf." };
  }
  if (file.size > MAX_DRAFT_BYTES) {
    return { valid: false, code: "FILE_TOO_LARGE", message: "Ukuran draf melebihi batas 15 MB." };
  }
  return { valid: true };
}

export function validateTemplateFile(file: File | null | undefined): ValidationResult {
  if (!file) return { valid: false, code: "FILE_REQUIRED", message: "Pilih template terlebih dahulu." };
  if (extensionOf(file.name) !== ".docx") {
    return { valid: false, code: "INVALID_FILE_TYPE", message: "Template hanya menerima file .docx." };
  }
  if (file.size > MAX_TEMPLATE_BYTES) {
    return { valid: false, code: "FILE_TOO_LARGE", message: "Ukuran template melebihi batas 10 MB." };
  }
  return { valid: true };
}

export function validateRawText(text: string): ValidationResult {
  if (!text.trim()) return { valid: false, code: "EMPTY_TEXT", message: "Teks draf tidak boleh kosong." };
  if (text.length > MAX_RAW_TEXT_CHARS) {
    return { valid: false, code: "TEXT_TOO_LARGE", message: "Teks draf melebihi batas 150.000 karakter." };
  }
  return { valid: true };
}

export function countWords(text: string): number {
  return text.trim() ? text.trim().split(/\s+/u).length : 0;
}
