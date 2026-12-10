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
    <section className="border border-border bg-surface p-5 sm:p-6" aria-labelledby="progress-title" aria-live="polite">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><p className="font-mono text-[11px] uppercase tracking-[0.14em] text-primary">Pemrosesan</p><h2 id="progress-title" className="mt-1 text-xl font-semibold tracking-tight text-ink">{failed ? "Perlu perhatian" : labels[status]}</h2></div>
        <span className="font-mono text-sm text-secondary">{progress}%</span>
      </div>
      <div className="mt-5 h-2 overflow-hidden bg-[var(--bg-subtle)]" aria-label={`Progress ${progress}%`} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}><div className={`h-full transition-[width] duration-500 ${failed ? "bg-[#b91c1c]" : "bg-primary"}`} style={{ width: `${progress}%` }} /></div>
      <p className="mt-4 text-sm leading-6 text-secondary">{error?.message ?? job?.current_step ?? "Menyiapkan permintaan..."}</p>
      {job && job.total_chunks > 0 && <p className="mt-2 font-mono text-xs text-muted">Bagian selesai: {job.completed_chunks} / {job.total_chunks}</p>}
      {!failed && status !== "completed" && <p className="mt-4 border-l-2 border-[#fcd34d] bg-[var(--status-warning-bg)] p-3 text-xs leading-5 text-[var(--status-warning-text)]">Server gratis memproses antrean secara bertahap agar tetap berada dalam batas layanan.</p>}
      {job?.error_code && <p className="mt-3 font-mono text-xs text-[#b91c1c]">Kode: {job.error_code}</p>}
    </section>
  );
}
