import { describe, expect, it } from "vitest";

import {
  MAX_DRAFT_BYTES,
  MAX_RAW_TEXT_CHARS,
  MAX_TEMPLATE_BYTES,
  countWords,
  validateDraftFile,
  validateRawText,
  validateTemplateFile,
} from "@/lib/validators";

const file = (name: string, size: number) => new File([new Uint8Array(size)], name);

describe("browser input validators", () => {
  it("accepts supported draft files within the limit", () => {
    expect(validateDraftFile(file("draft.DOCX", MAX_DRAFT_BYTES))).toEqual({ valid: true });
    expect(validateDraftFile(file("paper.pdf", MAX_DRAFT_BYTES))).toEqual({ valid: true });
  });

  it("rejects unsupported or oversized draft files", () => {
    expect(validateDraftFile(file("draft.exe", 10))).toMatchObject({ valid: false, code: "INVALID_FILE_TYPE" });
    expect(validateDraftFile(file("draft.docx", MAX_DRAFT_BYTES + 1))).toMatchObject({ valid: false, code: "FILE_TOO_LARGE" });
  });

  it("validates custom templates separately from drafts", () => {
    expect(validateTemplateFile(file("template.pdf", 10))).toMatchObject({ valid: false, code: "INVALID_FILE_TYPE" });
    expect(validateTemplateFile(file("template.docx", MAX_TEMPLATE_BYTES + 1))).toMatchObject({ valid: false, code: "FILE_TOO_LARGE" });
    expect(validateTemplateFile(file("template.docx", MAX_TEMPLATE_BYTES))).toEqual({ valid: true });
  });

  it("enforces pasted text limits and counts words", () => {
    expect(validateRawText(" ")).toMatchObject({ valid: false, code: "EMPTY_TEXT" });
    expect(validateRawText("a".repeat(MAX_RAW_TEXT_CHARS + 1))).toMatchObject({ valid: false, code: "TEXT_TOO_LARGE" });
    expect(validateRawText("Satu dua\n tiga")).toEqual({ valid: true });
    expect(countWords("Satu dua\n tiga")).toBe(3);
  });
});
