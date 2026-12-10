"use client";

import React, { useEffect, useRef, useState } from "react";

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
    <section className="preview-card" aria-labelledby="preview-title">
      <div className="preview-toolbar">
        <div className="preview-heading"><div><p className="section-kicker">Pratinjau</p><h2 id="preview-title">Hasil DOCX</h2></div></div>
        <div className="zoom-group" role="group" aria-label="Ukuran pratinjau">{zooms.map((value) => <button type="button" key={value} onClick={() => setZoom(value)} aria-pressed={zoom === value} className="zoom-button">{value * 100}%</button>)}</div>
      </div>
      <div className="preview-viewport">
        {loading && <p className="empty-copy" role="status">Mengambil file hasil...</p>}
        {!loading && !blob && <p className="empty-copy">Pratinjau akan muncul setelah dokumen selesai.</p>}
        {renderError && <p className="queue-note" role="alert">{renderError}</p>}
        <div ref={containerRef} className="docx-preview-container" style={{ transform: `scale(${zoom})`, marginBottom: `${(zoom - 1) * 720}px` }} />
      </div>
    </section>
  );
}
