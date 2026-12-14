import React, { useState } from "react";

import { ProcessingIllustration } from "@/components/ProcessingIllustration";
import type { JobStatusResponse } from "@/types/api";

interface JobProgressViewProps {
  job: JobStatusResponse | null;
  submitting: boolean;
  error: Error | null;
  estimatedSeconds?: number | null;
}

const labels: Record<string, string> = {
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
  const [paused, setPaused] = useState(false);
  if (!submitting && !job && !error) return null;
  const status = job?.status ?? "queued";
  const progress = job?.progress_percent ?? 0;
  const failed = status === "failed" || status === "expired" || Boolean(error);
  const active = !failed && status !== "completed";
  const estimate = estimatedSeconds === null || estimatedSeconds === undefined ? "Menghitung estimasi..." : estimatedSeconds >= 60 ? `sekitar ${Math.ceil(estimatedSeconds / 60)} menit` : `sekitar ${Math.max(1, estimatedSeconds)} detik`;

  return (
    <section className="progress-card" aria-labelledby="progress-title" aria-live="polite">
      {active && <div className="progress-visual"><ProcessingIllustration stage={status} paused={paused} /><button type="button" className="motion-toggle" onClick={() => setPaused((current) => !current)}>{paused ? "Putar animasi" : "Jeda animasi"}</button></div>}
      <div className="progress-heading">
        <div><p className="section-kicker">Pemrosesan</p><h2 id="progress-title">{failed ? "Perlu perhatian" : labels[status]}</h2></div>
        <div className="progress-indicator">{active && <progress className="loading-spinner" aria-label="Pemrosesan sedang berlangsung" />}<span>{progress}%</span></div>
      </div>
      <div className="progress-track" aria-label={`Progress ${progress}%`} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}><div className={`progress-fill${failed ? " failed" : ""}`} style={{ width: `${progress}%` }} /></div>
      <div className="progress-status"><p className="progress-copy">{error?.message ?? job?.current_step ?? "Menyiapkan permintaan..."}</p>{active && <p className="time-estimate" role="status">Estimasi sisa waktu: <strong>{estimate}</strong></p>}</div>
      {job && job.total_chunks > 0 && <p className="progress-meta">Bagian selesai: {job.completed_chunks} / {job.total_chunks}</p>}
      {active && <p className="queue-note">Server gratis memproses antrean secara bertahap agar tetap berada dalam batas layanan. Estimasi diperbarui setiap kali status terbaru diterima.</p>}
      {job?.error_code && <p className="inline-error">Kode: {job.error_code}</p>}
    </section>
  );
}
