"use client";

import React, { useEffect, useRef, useState } from "react";

import type { DiffItem } from "@/types/api";

interface DocxPreviewPaneProps {
  blob: Blob | null;
  loading: boolean;
  diffItems?: DiffItem[];
  rejectedDiffIds?: string[];
  focusedDiffId?: string | null;
  markChanges?: boolean;
}

const noDiffItems: DiffItem[] = [];
const noRejectedIds: string[] = [];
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

type TextToken = { end: number; start: number; value: string };

function tokenize(value: string): TextToken[] {
  return Array.from(value.matchAll(/\s+|\S+/gu), (match) => ({ start: match.index ?? 0, end: (match.index ?? 0) + match[0].length, value: match[0] }));
}

function changedTokenRanges(original: string, corrected: string): Array<{ start: number; end: number }> {
  const before = tokenize(original);
  const after = tokenize(corrected);
  // shortcut: cap diff memory for unusually long blocks; highlight their changed middle until offsets are available.
  if (before.length * after.length > 250_000) {
    let start = 0;
    let end = corrected.length;
    while (start < original.length && start < end && original[start] === corrected[start]) start += 1;
    while (end > start && original[original.length - (corrected.length - end) - 1] === corrected[end - 1]) end -= 1;
    return [{ start: Math.max(0, Math.min(start, end - 1)), end }];
  }

  const table = Array.from({ length: before.length + 1 }, () => new Uint32Array(after.length + 1));
  for (let beforeIndex = before.length - 1; beforeIndex >= 0; beforeIndex -= 1) {
    for (let afterIndex = after.length - 1; afterIndex >= 0; afterIndex -= 1) {
      table[beforeIndex][afterIndex] = before[beforeIndex].value === after[afterIndex].value
        ? table[beforeIndex + 1][afterIndex + 1] + 1
        : Math.max(table[beforeIndex + 1][afterIndex], table[beforeIndex][afterIndex + 1]);
    }
  }

  const ranges: Array<{ start: number; end: number }> = [];
  let beforeIndex = 0;
  let afterIndex = 0;
  while (afterIndex < after.length) {
    if (beforeIndex < before.length && before[beforeIndex].value === after[afterIndex].value) {
      beforeIndex += 1;
      afterIndex += 1;
    } else if (beforeIndex < before.length && table[beforeIndex + 1][afterIndex] >= table[beforeIndex][afterIndex + 1]) {
      beforeIndex += 1;
    } else {
      ranges.push({ start: after[afterIndex].start, end: after[afterIndex].end });
      afterIndex += 1;
    }
  }
  return ranges;
}

function markRange(root: HTMLElement, start: number, end: number, delayMs: number, diffId: string): void {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const parts: Array<{ node: Text; start: number; end: number }> = [];
  let position = 0;
  let node = walker.nextNode() as Text | null;
  while (node) {
    const from = Math.max(0, start - position);
    const to = Math.min(node.length, end - position);
    if (from < to) parts.push({ node, start: from, end: to });
    position += node.length;
    node = walker.nextNode() as Text | null;
  }
  for (const part of parts.reverse()) {
    const range = document.createRange();
    range.setStart(part.node, part.start);
    range.setEnd(part.node, part.end);
    const mark = document.createElement("mark");
    mark.className = "docx-change-mark";
    mark.dataset.diffId = diffId;
    mark.style.setProperty("--mark-gravity-delay", `${delayMs}ms`);
    range.surroundContents(mark);
    if (/\s/u.test(mark.textContent ?? "")) mark.dataset.gravityMultiword = "true";
  }
}

function markPreviewChanges(container: HTMLElement, diffItems: DiffItem[], rejectedDiffIds: string[]): number {
  const rejected = new Set(rejectedDiffIds);
  const paragraphs = Array.from(container.querySelectorAll<HTMLElement>(".docx-wrapper > section.docx > article p"));
  const used = new Set<HTMLElement>();
  let unmatched = 0;
  let animatedWordIndex = 0;
  for (const item of diffItems) {
    if (rejected.has(item.diff_id)) continue;
    const matches = paragraphs.filter((element) => !used.has(element) && element.textContent === item.corrected);
    if (matches.length !== 1) { unmatched += 1; continue; }
    const paragraph = matches[0];
    used.add(paragraph);
    const ranges = changedTokenRanges(item.original, item.corrected);
    if (ranges.length === 0) { unmatched += 1; continue; }
    const delays = ranges.map(() => {
      const delayMs = (animatedWordIndex % 8) * 180;
      animatedWordIndex += 1;
      return delayMs;
    });
    for (let index = ranges.length - 1; index >= 0; index -= 1) {
      markRange(paragraph, ranges[index].start, ranges[index].end, delays[index], item.diff_id);
    }
  }
  return unmatched;
}

function observeVisibleMarks(viewport: HTMLElement, container: HTMLElement): () => void {
  const marks = Array.from(container.querySelectorAll<HTMLElement>("mark.docx-change-mark"));
  if (marks.length === 0) return () => {};
  if (typeof IntersectionObserver === "undefined") {
    for (const mark of marks) mark.dataset.gravityVisible = "true";
    return () => {};
  }
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        (entry.target as HTMLElement).dataset.gravityVisible = entry.isIntersecting ? "true" : "false";
      }
    },
    { root: viewport, rootMargin: "48px 0px" },
  );
  for (const mark of marks) {
    mark.dataset.gravityVisible = "false";
    observer.observe(mark);
  }
  return () => observer.disconnect();
}

function applyFocusedMark(container: HTMLElement, focusedDiffId: string | null): void {
  const marks = Array.from(container.querySelectorAll<HTMLElement>("mark.docx-change-mark"));
  let firstFocused: HTMLElement | null = null;
  for (const mark of marks) {
    const matched = Boolean(focusedDiffId) && mark.dataset.diffId === focusedDiffId;
    mark.dataset.focused = matched ? "true" : "false";
    if (matched && !firstFocused) firstFocused = mark;
  }
  if (firstFocused && typeof firstFocused.scrollIntoView === "function") {
    firstFocused.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" });
  }
}

export function DocxPreviewPane({
  blob,
  loading,
  diffItems = noDiffItems,
  rejectedDiffIds = noRejectedIds,
  focusedDiffId = null,
  markChanges = false,
}: DocxPreviewPaneProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const focusedDiffIdRef = useRef<string | null>(focusedDiffId);
  focusedDiffIdRef.current = focusedDiffId;
  const [zoom, setZoom] = useState<Zoom | "fit">("fit");
  const [fitZoom, setFitZoom] = useState(0.75);
  const [contentSize, setContentSize] = useState({ width: 1, height: 1 });
  const [renderError, setRenderError] = useState<string | null>(null);
  const [unmatchedChanges, setUnmatchedChanges] = useState(0);

  useEffect(() => {
    let active = true;
    let disconnectObserver: (() => void) | null = null;
    const container = containerRef.current;
    if (!container) return;
    container.replaceChildren();
    setRenderError(null);
    setUnmatchedChanges(0);
    setFitZoom(1);
    setContentSize({ width: 1, height: 1 });
    if (!blob) return;

    void import("docx-preview").then(async ({ renderAsync }) => {
      if (!active || !containerRef.current) return;
      await renderAsync(blob, containerRef.current, undefined, { inWrapper: true, ignoreWidth: false });
      if (typeof document.fonts?.ready?.then === "function") await document.fonts.ready;
      if (!active || !containerRef.current) return;
      setUnmatchedChanges(markPreviewChanges(containerRef.current, diffItems, rejectedDiffIds));
      paginatePreview(containerRef.current);
      if (!active || !viewportRef.current || !containerRef.current) return;
      disconnectObserver = observeVisibleMarks(viewportRef.current, containerRef.current);
      applyFocusedMark(containerRef.current, focusedDiffIdRef.current);
      const { width: renderedWidth, height: renderedHeight } = measurePreview(containerRef.current);
      const availableWidth = Math.max(1, viewportRef.current.clientWidth - 32);
      setContentSize({ width: renderedWidth, height: renderedHeight });
      setFitZoom(Math.min(1, availableWidth / Math.max(1, renderedWidth)));
    }).catch(() => {
      if (active) setRenderError("Pratinjau belum dapat dirender. File tetap dapat diunduh.");
    });

    return () => {
      active = false;
      disconnectObserver?.();
      container.replaceChildren();
    };
  }, [blob, diffItems, rejectedDiffIds]);

  useEffect(() => {
    if (containerRef.current) containerRef.current.dataset.markChanges = String(markChanges);
  }, [markChanges]);

  useEffect(() => {
    if (containerRef.current) applyFocusedMark(containerRef.current, focusedDiffId);
  }, [focusedDiffId, markChanges]);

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
        {unmatchedChanges > 0 && <p className="preview-mark-status" role="status">{unmatchedChanges} perubahan hanya tersedia di audit karena tidak dapat dipetakan dengan pasti ke pratinjau.</p>}
        {loading && <p className="empty-copy" role="status">Mengambil file hasil...</p>}
        {!loading && !blob && <p className="empty-copy">Pratinjau akan muncul setelah dokumen selesai.</p>}
        {renderError && <p className="queue-note" role="alert">{renderError}</p>}
        <div className="docx-preview-frame" style={{ width: frameWidth, height: frameHeight }}>
          <div ref={containerRef} className="docx-preview-container" data-mark-changes={markChanges} style={{ transform: `scale(${scale})` }} />
        </div>
      </div>
    </section>
  );
}
