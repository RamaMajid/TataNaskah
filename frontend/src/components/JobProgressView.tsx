import React from "react";

import { ProcessingIllustration } from "@/components/ProcessingIllustration";
import type { JobStatusResponse } from "@/types/api";

interface JobProgressViewProps {
  job: JobStatusResponse | null;
  submitting: boolean;
  error: Error | null;
  estimatedSeconds?: number | null;
}

const labels: Record<JobStatusResponse["status"], string> = {
  queued: "Menunggu antrean",
  extracting: "Mengekstrak dokumen",
  inspecting_template: "Memeriksa template",
  processing_ai: "Memeriksa isi dokumen",
  building_docx: "Menyusun file DOCX",
  completed: "Dokumen selesai",
  failed: "Pemrosesan gagal",
  expired: "Sesi kedaluwarsa",
};

export function JobProgressView({ job, submitting, error, estimatedSeconds }: JobProgressViewProps) {
  if (!submitting && !job && !error) return null;
  const status = job?.status ?? "queued";
  const failed = status === "failed" || status === "expired" || Boolean(error);
  const active = !failed && status !== "completed";
  const estimate = estimatedSeconds == null ? "Menghitung estimasi..." : estimatedSeconds >= 60 ? `sekitar ${Math.ceil(estimatedSeconds / 60)} menit` : `sekitar ${Math.max(1, estimatedSeconds)} detik`;

  return (
    <section className="progress-card" aria-labelledby="progress-title" aria-live="polite">
      <div className={active ? "progress-layout" : undefined}>
        {active && <ProcessingIllustration stage={status} />}
        <div className="progress-content">
          <div className="progress-heading">
            <div><p className="section-kicker">Pemrosesan</p><h2 id="progress-title">{failed ? "Perlu perhatian" : job ? labels[status] : "Mengirim dokumen"}</h2></div>
            {job && <span className="progress-indicator">{job.progress_percent}%</span>}
          </div>
          {job && <div className="progress-track" aria-label="Progres pemrosesan" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={job.progress_percent}><div className={`progress-fill${failed ? " failed" : ""}`} style={{ width: `${job.progress_percent}%` }} /></div>}
          <p className="progress-copy">{error?.message ?? job?.current_step ?? "Menunggu konfirmasi dari server."}</p>
          {job && active && <p className="time-estimate" role="status">Estimasi sisa waktu: <strong>{estimate}</strong></p>}
          {job && job.total_chunks > 0 && <p className="progress-meta">Bagian selesai: {job.completed_chunks} / {job.total_chunks}</p>}
          {job && active && <p className="queue-note">Server gratis memproses antrean secara bertahap agar tetap berada dalam batas layanan. Estimasi diperbarui setiap kali status terbaru diterima.</p>}
          {job?.error_code && <p className="inline-error">Kode: {job.error_code}</p>}
        </div>
      </div>
    </section>
  );
}
