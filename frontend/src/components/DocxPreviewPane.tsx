"use client";

import React, { useEffect, useRef, useState } from "react";

interface DocxPreviewPaneProps {
  blob: Blob | null;
  loading: boolean;
}

const zooms = [0.5, 0.75, 1, 1.25] as const;
type Zoom = (typeof zooms)[number];

export function DocxPreviewPane({ blob, loading }: DocxPreviewPaneProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState<Zoom | "fit">("fit");
  const [fitZoom, setFitZoom] = useState(0.75);
  const [contentSize, setContentSize] = useState({ width: 1, height: 1 });
  const [renderError, setRenderError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const container = containerRef.current;
    if (!container) return;
    container.replaceChildren();
    setRenderError(null);
    setFitZoom(1);
    setContentSize({ width: 1, height: 1 });
    if (!blob) return;

    void import("docx-preview").then(async ({ renderAsync }) => {
      if (!active || !containerRef.current) return;
      await renderAsync(blob, containerRef.current, undefined, { inWrapper: true, ignoreWidth: false });
      if (!active || !viewportRef.current || !containerRef.current) return;
      const page = containerRef.current.querySelector<HTMLElement>("section.docx");
      const renderedWidth = page?.offsetWidth || containerRef.current.scrollWidth;
      const renderedHeight = containerRef.current.scrollHeight;
      const availableWidth = Math.max(1, viewportRef.current.clientWidth - 32);
      setContentSize({ width: renderedWidth, height: renderedHeight });
      setFitZoom(Math.min(1, availableWidth / Math.max(1, renderedWidth)));
    }).catch(() => {
      if (active) setRenderError("Pratinjau belum dapat dirender. File tetap dapat diunduh.");
    });

    return () => {
      active = false;
      container.replaceChildren();
    };
  }, [blob]);

  useEffect(() => {
    const updateFitZoom = () => {
      const viewport = viewportRef.current;
      const container = containerRef.current;
      if (!viewport || !container) return;
      const renderedWidth = container.scrollWidth;
      const renderedHeight = container.scrollHeight;
      setContentSize({ width: renderedWidth, height: renderedHeight });
      setFitZoom(Math.min(1, Math.max(0.25, (viewport.clientWidth - 32) / renderedWidth)));
    };
    window.addEventListener("resize", updateFitZoom);
    return () => window.removeEventListener("resize", updateFitZoom);
  }, [blob]);

  const scale = zoom === "fit" ? fitZoom : zoom;
  const frameWidth = Math.max(1, contentSize.width * scale);
  const frameHeight = Math.max(1, contentSize.height * scale);

  return (
    <section className="preview-card" aria-labelledby="preview-title">
      <div className="preview-toolbar">
        <div className="preview-heading"><div><p className="section-kicker">Pratinjau</p><h2 id="preview-title">Hasil DOCX</h2></div></div>
        <div className="zoom-group" role="group" aria-label="Ukuran pratinjau">
          <button type="button" onClick={() => setZoom("fit")} aria-pressed={zoom === "fit"} className="zoom-button">Pas layar</button>
          {zooms.map((value) => <button type="button" key={value} onClick={() => setZoom(value)} aria-pressed={zoom === value} className="zoom-button">{value * 100}%</button>)}
        </div>
      </div>
      <div ref={viewportRef} className="preview-viewport">
        {loading && <p className="empty-copy" role="status">Mengambil file hasil...</p>}
        {!loading && !blob && <p className="empty-copy">Pratinjau akan muncul setelah dokumen selesai.</p>}
        {renderError && <p className="queue-note" role="alert">{renderError}</p>}
        <div className="docx-preview-frame" style={{ width: frameWidth, height: frameHeight }}>
          <div ref={containerRef} className="docx-preview-container" style={{ transform: `scale(${scale})` }} />
        </div>
      </div>
    </section>
  );
}
