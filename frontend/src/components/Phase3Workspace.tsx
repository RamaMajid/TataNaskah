"use client";

import React, { useState } from "react";

import { DiffAuditPanel } from "@/components/DiffAuditPanel";
import { DocxPreviewPane } from "@/components/DocxPreviewPane";
import { JobProgressView } from "@/components/JobProgressView";
import { PrivacyBanner } from "@/components/PrivacyBanner";
import type { JobDecisionAction, JobStatusResponse } from "@/types/api";

interface Phase3WorkspaceProps {
  sourceText: string;
  job: JobStatusResponse | null;
  submitting: boolean;
  loadingBlob: boolean;
  applyingDecisions?: boolean;
  blob: Blob | null;
  error: Error | null;
  estimatedSeconds?: number | null;
  onLoadBlob: () => Promise<Blob | null>;
  onDecisionChange?: (diffId: string, decision: JobDecisionAction) => Promise<boolean>;
  onDelete: () => Promise<boolean>;
  onReset?: () => void;
}

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/gu, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character] ?? character);

function downloadText(filename: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

export function Phase3Workspace({
  sourceText,
  job,
  submitting,
  loadingBlob,
  applyingDecisions = false,
  blob,
  error,
  estimatedSeconds,
  onLoadBlob,
  onDecisionChange,
  onDelete,
  onReset,
}: Phase3WorkspaceProps) {
  const [deleting, setDeleting] = useState(false);
  const [activePane, setActivePane] = useState<"preview" | "audit">("preview");
  const [reviewMode, setReviewMode] = useState<"clean" | "marked">("clean");
  const [focusedDiffId, setFocusedDiffId] = useState<string | null>(null);
  if (!job && !submitting && !error) return null;

  const outputFilename = job?.output_filename || "TataNaskah_hasil.docx";
  const baseStem = outputFilename.replace(/\.docx$/iu, "") || "TataNaskah_hasil";
  const exportContent = job?.export_text ?? sourceText;

  const handleDownload = async () => {
    const result = await onLoadBlob();
    if (!result) return;
    const url = URL.createObjectURL(result);
    const link = document.createElement("a");
    link.href = url;
    link.download = outputFilename;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  const handleDelete = async () => {
    setDeleting(true);
    await onDelete();
    setDeleting(false);
  };

  const handleFocusDiff = (diffId: string) => {
    setReviewMode("marked");
    setActivePane("preview");
    setFocusedDiffId(diffId);
  };

  const downloadMarkdown = () => downloadText(`${baseStem}.md`, exportContent, "text/markdown;charset=utf-8");
  const downloadPlainText = () => downloadText(`${baseStem}.txt`, exportContent, "text/plain;charset=utf-8");
  const downloadHtml = () =>
    downloadText(
      `${baseStem}.html`,
      `<!doctype html><html lang="id"><head><meta charset="utf-8"><title>${escapeHtml(baseStem)}</title></head><body><header><img src="/brand/tatanaskah-icon.svg" alt="TataNaskah" width="48" height="48"><p>Ruang kerja editorial</p></header><main>${escapeHtml(exportContent).split(/\n{2,}/u).map((paragraph) => `<p>${paragraph.replace(/\n/gu, "<br>")}</p>`).join("")}</main><footer>TataNaskah · Hasil sementara</footer></body></html>`,
      "text/html;charset=utf-8",
    );

  return (
    <div className="result-shell">
      <div className="result-header">
        <div>
          <p className="section-kicker">Tahap 3</p>
          <h2>Periksa hasil</h2>
        </div>
        <div className="result-header-meta">
          <p>Pratinjau dan audit tersedia sebelum unduhan.</p>
          {onReset && (
            <button type="button" onClick={onReset} className="btn btn-outline btn-sm">
              Proses Dokumen Baru
            </button>
          )}
        </div>
      </div>
      <JobProgressView job={job} submitting={submitting} error={error} estimatedSeconds={estimatedSeconds} />
      {job?.status === "completed" && (
        <>
          <div className="result-actions">
            <PrivacyBanner expiresAt={job.expires_at} deleting={deleting} onDelete={() => void handleDelete()} />
            <div className="export-actions">
              <button
                type="button"
                onClick={() => void handleDownload()}
                disabled={loadingBlob || applyingDecisions}
                className="primary-button"
              >
                {loadingBlob || applyingDecisions ? "Menyiapkan file..." : "Unduh .docx"}
              </button>
              <button type="button" onClick={downloadMarkdown} disabled={applyingDecisions} className="secondary-button">
                Ekspor .md
              </button>
              <button type="button" onClick={downloadPlainText} disabled={applyingDecisions} className="secondary-button">
                Ekspor .txt
              </button>
              <button type="button" onClick={downloadHtml} disabled={applyingDecisions} className="secondary-button">
                Ekspor .html
              </button>
            </div>
          </div>
          <div className="review-controls" aria-label="Mode tampilan perubahan">
            <span className="field-label">Tampilan hasil</span>
            <button
              type="button"
              className="diff-action"
              aria-pressed={reviewMode === "marked"}
              onClick={() => { setReviewMode("marked"); setActivePane("preview"); }}
            >
              Tandai Perubahan
            </button>
            <button
              type="button"
              className="diff-action"
              aria-pressed={reviewMode === "clean"}
              onClick={() => { setReviewMode("clean"); setActivePane("preview"); }}
            >
              Pratinjau Bersih
            </button>
          </div>
          <div className="result-tabs" role="tablist" aria-label="Hasil dokumen">
            <button
              type="button"
              role="tab"
              id="result-tab-preview"
              aria-controls="result-panel-preview"
              aria-selected={activePane === "preview"}
              tabIndex={activePane === "preview" ? 0 : -1}
              onClick={() => setActivePane("preview")}
              className="result-tab"
            >
              Pratinjau
            </button>
            <button
              type="button"
              role="tab"
              id="result-tab-audit"
              aria-controls="result-panel-audit"
              aria-selected={activePane === "audit"}
              tabIndex={activePane === "audit" ? 0 : -1}
              onClick={() => setActivePane("audit")}
              className="result-tab"
            >
              Audit perubahan
            </button>
          </div>
          <div className="result-grid">
            <div
              id="result-panel-preview"
              role="tabpanel"
              aria-labelledby="result-tab-preview"
              className={`result-panel${activePane === "preview" ? "" : " is-mobile-hidden"}`}
            >
              <DocxPreviewPane
                blob={blob}
                loading={loadingBlob}
                diffItems={job.diff_items}
                rejectedDiffIds={job.rejected_diff_ids}
                focusedDiffId={focusedDiffId}
                markChanges={reviewMode === "marked"}
              />
              <p className="review-note">
                {reviewMode === "marked"
                  ? "Koreksi teks ditandai di kertas pratinjau. Perubahan format diringkas di panel audit. File unduhan tetap bersih."
                  : "Pratinjau bersih menampilkan hasil dokumen tanpa penanda audit."}
              </p>
            </div>
            <div
              id="result-panel-audit"
              role="tabpanel"
              aria-labelledby="result-tab-audit"
              className={`result-panel${activePane === "audit" ? "" : " is-mobile-hidden"}`}
            >
              <DiffAuditPanel
                diffItems={job.diff_items}
                formattingSummary={job.formatting_summary}
                typoCheck={job.typo_check}
                rejectedDiffIds={job.rejected_diff_ids}
                applyingDecisions={applyingDecisions}
                activeDiffId={focusedDiffId}
                onDecisionChange={onDecisionChange}
                onFocusDiff={handleFocusDiff}
              />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
