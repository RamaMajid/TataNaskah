"use client";

import React, { useEffect, useRef, useState } from "react";

interface DocxPreviewPaneProps {
  blob: Blob | null;
  loading: boolean;
}

const zooms = [0.5, 0.75, 1, 1.25] as const;
type Zoom = (typeof zooms)[number];

type Rect = { bottom: number; top: number; width: number; height: number };

function rectOf(element: Element): Rect {
  const rect = element.getBoundingClientRect();
  return { bottom: rect.bottom, top: rect.top, width: rect.width, height: rect.height };
}

function pageContentBottom(page: HTMLElement): number {
  const pageRect = rectOf(page);
  const renderedHeight = page.offsetHeight || pageRect.height;
  const pageHeight = Number.parseFloat(getComputedStyle(page).minHeight) || renderedHeight;
  const scale = renderedHeight > 0 ? pageRect.height / renderedHeight : 1;
  const paddingBottom = Number.parseFloat(getComputedStyle(page).paddingBottom) || 0;
  return pageRect.top + (pageHeight - paddingBottom) * scale;
}

function rangeToTextOffset(root: HTMLElement, offset: number): Range {
  const range = document.createRange();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let remaining = offset;
  let node: Node | null = walker.nextNode();

  while (node) {
    const length = node.textContent?.length ?? 0;
    if (remaining <= length) {
      range.setStart(root, 0);
      range.setEnd(node, remaining);
      return range;
    }
    remaining -= length;
    node = walker.nextNode();
  }

  range.selectNodeContents(root);
  return range;
}

function paragraphFragment(paragraph: HTMLElement, textLength: number): HTMLElement {
  const fragment = paragraph.cloneNode(false) as HTMLElement;
  fragment.append(rangeToTextOffset(paragraph, textLength).cloneContents());
  return fragment;
}

function largestFittingPrefix(paragraph: HTMLElement, page: HTMLElement, article: HTMLElement): number {
  const total = paragraph.textContent?.length ?? 0;
  let low = 0;
  let high = total;

  while (low < high) {
    const candidate = Math.ceil((low + high) / 2);
    const probe = paragraphFragment(paragraph, candidate);
    article.append(probe);
    const fits = rectOf(probe).bottom <= pageContentBottom(page);
    probe.remove();
    if (fits) low = candidate;
    else high = candidate - 1;
  }

  return low;
}

function nextPage(template: HTMLElement, current: HTMLElement): [HTMLElement, HTMLElement] {
  const page = template.cloneNode(true) as HTMLElement;
  const article = page.querySelector<HTMLElement>(":scope > article");
  if (!article) return [page, document.createElement("article")];
  article.replaceChildren();
  current.after(page);
  return [page, article];
}

function paginateParagraph(
  paragraph: HTMLElement,
  initialPage: HTMLElement,
  initialArticle: HTMLElement,
  template: HTMLElement,
): [HTMLElement, HTMLElement] {
  let page = initialPage;
  let article = initialArticle;
  const remaining = paragraph;

  while (remaining.textContent) {
    article.append(remaining);
    if (rectOf(remaining).bottom <= pageContentBottom(page)) return [page, article];
    article.removeChild(remaining);

    const prefixLength = largestFittingPrefix(remaining, page, article);
    if (prefixLength === 0) {
      if (article.children.length === 0) {
        // Keep an unbreakable first line visible rather than creating an empty page.
        page.style.overflow = "visible";
        page.dataset.previewOverflow = "visible";
        article.append(remaining);
        return [page, article];
      }
      [page, article] = nextPage(template, page);
      continue;
    }

    const prefix = remaining.cloneNode(false) as HTMLElement;
    prefix.append(rangeToTextOffset(remaining, prefixLength).extractContents());
    article.append(prefix);
    if (!remaining.textContent) return [page, article];
    [page, article] = nextPage(template, page);
  }

  return [page, article];
}

/** Split rendered blocks into real page sections because docx-preview clips overflow inside one section. */
function paginateSection(section: HTMLElement): boolean {
  const article = section.querySelector<HTMLElement>(":scope > article");
  if (!article || article.children.length === 0) return false;

  const template = section.cloneNode(true) as HTMLElement;
  template.querySelector<HTMLElement>(":scope > article")?.replaceChildren();
  const blocks = Array.from(article.children) as HTMLElement[];
  article.replaceChildren();

  let page = section;
  let pageArticle = page.querySelector<HTMLElement>(":scope > article");
  let hasUnsplitBlock = false;
  if (!pageArticle) return false;

  for (const block of blocks) {
    pageArticle.append(block);
    if (rectOf(block).bottom <= pageContentBottom(page)) continue;
    pageArticle.removeChild(block);

    if (block.tagName.toLowerCase() === "p" && block.textContent) {
      [page, pageArticle] = paginateParagraph(block, page, pageArticle, template);
      continue;
    }

    // Tables and other atomic blocks stay whole; visible overflow is safer than losing content.
    page.style.overflow = "visible";
    page.dataset.previewOverflow = "visible";
    pageArticle.append(block);
    hasUnsplitBlock = true;
  }

  return hasUnsplitBlock;
}

function paginatePreview(container: HTMLElement): boolean {
  const wrapper = container.querySelector<HTMLElement>(":scope > .docx-wrapper");
  if (!wrapper) return false;

  return Array.from(wrapper.querySelectorAll<HTMLElement>(":scope > section.docx"))
    .map((section) => paginateSection(section))
    .some(Boolean);
}

function measurePreview(container: HTMLElement): { width: number; height: number } {
  const pages = Array.from(container.querySelectorAll<HTMLElement>(".docx-wrapper > section.docx"));
  const width = Math.max(1, ...pages.map((page) => page.offsetWidth));
  return { width, height: Math.max(1, container.scrollHeight) };
}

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
      if (typeof document.fonts?.ready?.then === "function") await document.fonts.ready;
      if (!active || !containerRef.current) return;
      paginatePreview(containerRef.current);
      if (!active || !viewportRef.current || !containerRef.current) return;
      const { width: renderedWidth, height: renderedHeight } = measurePreview(containerRef.current);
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
      const { width: renderedWidth, height: renderedHeight } = measurePreview(container);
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
