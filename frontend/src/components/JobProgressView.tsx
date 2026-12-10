import React from "react";

import type { JobStatusResponse } from "@/types/api";

interface JobProgressViewProps {
  job: JobStatusResponse | null;
  submitting: boolean;
  error: Error | null;
}

const labels: Record<string, string> = {
  queued: "Menunggu antrean",
  extracting: "Mengekstrak dokumen",
  processing_ai: "Memeriksa isi dokumen",
  building_docx: "Menyusun file DOCX",
  completed: "Dokumen selesai",
  failed: "Pemrosesan gagal",
  expired: "Sesi kedaluwarsa",
};

export function JobProgressView({ job, submitting, error }: JobProgressViewProps) {
  if (!submitting && !job && !error) return null;
  const status = job?.status ?? "queued";
  const progress = job?.progress_percent ?? 0;
  const failed = status === "failed" || status === "expired" || Boolean(error);

  return (
    <section className="progress-card" aria-labelledby="progress-title" aria-live="polite">
      <div className="progress-heading">
        <div><p className="section-kicker">Pemrosesan</p><h2 id="progress-title">{failed ? "Perlu perhatian" : labels[status]}</h2></div>
        <span>{progress}%</span>
      </div>
      <div className="progress-track" aria-label={`Progress ${progress}%`} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}><div className={`progress-fill${failed ? " failed" : ""}`} style={{ width: `${progress}%` }} /></div>
      <p className="progress-copy">{error?.message ?? job?.current_step ?? "Menyiapkan permintaan..."}</p>
      {job && job.total_chunks > 0 && <p className="progress-meta">Bagian selesai: {job.completed_chunks} / {job.total_chunks}</p>}
      {!failed && status !== "completed" && <p className="queue-note">Server gratis memproses antrean secara bertahap agar tetap berada dalam batas layanan.</p>}
      {job?.error_code && <p className="inline-error">Kode: {job.error_code}</p>}
    </section>
  );
}
