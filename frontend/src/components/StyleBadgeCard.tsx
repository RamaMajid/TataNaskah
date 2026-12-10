import React from "react";

import type { StyleSpec } from "@/types/api";

interface StyleBadgeCardProps {
  style: StyleSpec;
  label?: string;
}

const number = (value: number) => Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/0+$/u, "").replace(/\.$/u, "");

export function StyleBadgeCard({ style, label = "Gaya terdeteksi" }: StyleBadgeCardProps) {
  const margin = style.margins;
  return (
    <section className="border border-border bg-[var(--bg-subtle)] p-4" aria-label={label}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted">{label}</p>
          <p className="mt-1 text-sm font-semibold text-ink">{style.normal_font.family}, {number(style.normal_font.size_pt)}pt</p>
        </div>
        <span className="border border-[#bfdbfe] bg-primary-soft px-2 py-1 font-mono text-[11px] text-primary">
          {style.source}
        </span>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-xs sm:grid-cols-4">
        <div><dt className="text-muted">Spasi</dt><dd className="mt-1 font-mono text-ink">{number(style.line_spacing)}x</dd></div>
        <div><dt className="text-muted">Indentasi</dt><dd className="mt-1 font-mono text-ink">{number(style.first_line_indent_cm)} cm</dd></div>
        <div><dt className="text-muted">Margin</dt><dd className="mt-1 font-mono text-ink">{number(margin.top_cm)} / {number(margin.right_cm)} / {number(margin.bottom_cm)} / {number(margin.left_cm)}</dd></div>
        <div><dt className="text-muted">Halaman</dt><dd className="mt-1 font-mono text-ink">{number(style.page_width_cm)} x {number(style.page_height_cm)} cm</dd></div>
      </dl>
    </section>
  );
}
