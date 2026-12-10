"use client";

import { useEffect, useRef, useState } from "react";

interface DocxPreviewPaneProps {
  blob: Blob | null;
  loading: boolean;
}

const zooms = [0.75, 1, 1.25] as const;

export function DocxPreviewPane({ blob, loading }: DocxPreviewPaneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState<(typeof zooms)[number]>(1);
  const [renderError, setRenderError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const container = containerRef.current;
    if (!container) return;
    container.replaceChildren();
    setRenderError(null);
    if (!blob) return;

    void import("docx-preview").then(({ renderAsync }) => {
      if (!active || !containerRef.current) return;
      return renderAsync(blob, containerRef.current, undefined, { inWrapper: true, ignoreWidth: false });
    }).catch(() => {
      if (active) setRenderError("Pratinjau belum dapat dirender. File tetap dapat diunduh.");
    });

    return () => {
      active = false;
      container.replaceChildren();
    };
  }, [blob]);

  return (
    <section className="border border-border bg-surface" aria-labelledby="preview-title">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4">
        <div><p className="font-mono text-[11px] uppercase tracking-[0.14em] text-primary">Pratinjau</p><h2 id="preview-title" className="mt-1 text-lg font-semibold text-ink">Hasil DOCX</h2></div>
        <div className="flex gap-1" role="group" aria-label="Ukuran pratinjau">{zooms.map((value) => <button type="button" key={value} onClick={() => setZoom(value)} aria-pressed={zoom === value} className={`min-h-10 min-w-12 border px-2 text-xs font-semibold ${zoom === value ? "border-primary bg-primary-soft text-primary" : "border-border text-secondary hover:text-ink"}`}>{value * 100}%</button>)}</div>
      </div>
      <div className="min-h-[28rem] overflow-x-auto bg-[var(--bg-subtle)] p-4 sm:p-8">
        {loading && <p className="py-20 text-center text-sm text-secondary" role="status">Mengambil file hasil...</p>}
        {!loading && !blob && <p className="py-20 text-center text-sm text-muted">Pratinjau akan muncul setelah dokumen selesai.</p>}
        {renderError && <p className="mb-4 border border-[#fcd34d] bg-[var(--status-warning-bg)] p-3 text-sm text-[var(--status-warning-text)]" role="alert">{renderError}</p>}
        <div ref={containerRef} className="docx-preview-container mx-auto min-w-[680px] origin-top-left" style={{ transform: `scale(${zoom})`, transformOrigin: "top center", marginBottom: `${(zoom - 1) * 720}px` }} />
      </div>
    </section>
  );
}
