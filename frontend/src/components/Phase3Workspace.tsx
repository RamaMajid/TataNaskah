"use client";

import { useState } from "react";

import type { JobStatusResponse } from "@/types/api";
import { DocxPreviewPane } from "@/components/DocxPreviewPane";
import { DiffAuditPanel } from "@/components/DiffAuditPanel";
import { JobProgressView } from "@/components/JobProgressView";
import { PrivacyBanner } from "@/components/PrivacyBanner";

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
    URL.revokeObjectURL(url);
  };

  const handleDelete = async () => {
    setDeleting(true);
    await onDelete();
    setDeleting(false);
  };

  return (
    <section className="mt-8 space-y-5" aria-label="Hasil pemrosesan">
      <JobProgressView job={job} submitting={submitting} error={error} />
      {job?.status === "completed" && <>
        <div className="flex flex-wrap items-center justify-between gap-3"><PrivacyBanner expiresAt={job.expires_at} deleting={deleting} onDelete={() => void handleDelete()} /><button type="button" onClick={() => void handleDownload()} disabled={loadingBlob} className="min-h-11 bg-primary px-5 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-60">{loadingBlob ? "Mengambil file..." : "Unduh .docx"}</button></div>
        <div className="grid grid-cols-2 border-b border-border lg:hidden" role="tablist" aria-label="Hasil dokumen"><button type="button" role="tab" aria-selected={activePane === "preview"} onClick={() => setActivePane("preview")} className={`min-h-12 border-b-2 text-sm font-semibold ${activePane === "preview" ? "border-primary text-primary" : "border-transparent text-secondary"}`}>Pratinjau</button><button type="button" role="tab" aria-selected={activePane === "audit"} onClick={() => setActivePane("audit")} className={`min-h-12 border-b-2 text-sm font-semibold ${activePane === "audit" ? "border-primary text-primary" : "border-transparent text-secondary"}`}>Audit perubahan</button></div>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(20rem,1fr)]"><div className={activePane === "preview" ? "block" : "hidden lg:block"}><DocxPreviewPane blob={blob} loading={loadingBlob} /></div><div className={activePane === "audit" ? "block" : "hidden lg:block"}><DiffAuditPanel diffItems={job.diff_items} formattingSummary={job.formatting_summary} /></div></div>
      </>}
    </section>
  );
}
