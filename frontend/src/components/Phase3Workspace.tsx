"use client";

import React, { useState } from "react";

import { DiffAuditPanel } from "@/components/DiffAuditPanel";
import { DocxPreviewPane } from "@/components/DocxPreviewPane";
import { JobProgressView } from "@/components/JobProgressView";
import { PrivacyBanner } from "@/components/PrivacyBanner";
import type { JobStatusResponse } from "@/types/api";

interface Phase3WorkspaceProps {
  job: JobStatusResponse | null;
  submitting: boolean;
  loadingBlob: boolean;
  blob: Blob | null;
  error: Error | null;
  onLoadBlob: () => Promise<Blob | null>;
  onDelete: () => Promise<boolean>;
}

export function Phase3Workspace({ job, submitting, loadingBlob, blob, error, onLoadBlob, onDelete }: Phase3WorkspaceProps) {
  const [deleting, setDeleting] = useState(false);
  const [activePane, setActivePane] = useState<"preview" | "audit">("preview");
  if (!job && !submitting && !error) return null;

  const handleDownload = async () => {
    const result = await onLoadBlob();
    if (!result) return;
    const url = URL.createObjectURL(result);
    const link = document.createElement("a");
    link.href = url;
    link.download = "TataNaskah_hasil.docx";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  const handleDelete = async () => {
    setDeleting(true);
    await onDelete();
    setDeleting(false);
  };

  return (
    <div className="result-shell">
      <div className="result-header"><div><p className="section-kicker">Tahap 3</p><h2>Periksa hasil</h2></div><p>Pratinjau dan audit tersedia sebelum unduhan.</p></div>
      <JobProgressView job={job} submitting={submitting} error={error} />
      {job?.status === "completed" && <>
        <div className="result-actions"><PrivacyBanner expiresAt={job.expires_at} deleting={deleting} onDelete={() => void handleDelete()} /><button type="button" onClick={() => void handleDownload()} disabled={loadingBlob} className="primary-button">{loadingBlob ? "Mengambil file..." : "Unduh .docx"}</button></div>
        <div className="result-tabs" role="tablist" aria-label="Hasil dokumen">
          <button type="button" role="tab" id="result-tab-preview" aria-controls="result-panel-preview" aria-selected={activePane === "preview"} tabIndex={activePane === "preview" ? 0 : -1} onClick={() => setActivePane("preview")} className="result-tab">Pratinjau</button>
          <button type="button" role="tab" id="result-tab-audit" aria-controls="result-panel-audit" aria-selected={activePane === "audit"} tabIndex={activePane === "audit" ? 0 : -1} onClick={() => setActivePane("audit")} className="result-tab">Audit perubahan</button>
        </div>
        <div className="result-grid">
          <div id="result-panel-preview" role="tabpanel" aria-labelledby="result-tab-preview" className={`result-panel${activePane === "preview" ? "" : " is-hidden"}`}><DocxPreviewPane blob={blob} loading={loadingBlob} /></div>
          <div id="result-panel-audit" role="tabpanel" aria-labelledby="result-tab-audit" className={`result-panel${activePane === "audit" ? "" : " is-hidden"}`}><DiffAuditPanel diffItems={job.diff_items} formattingSummary={job.formatting_summary} /></div>
        </div>
      </>}
    </div>
  );
}
