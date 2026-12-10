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
    <section className="style-badge mt-3" aria-label={label}>
      <div className="style-badge-header">
        <div>
          <p className="mono-note text-muted">{label}</p>
          <p className="style-badge-name">{style.normal_font.family}, {number(style.normal_font.size_pt)}pt</p>
        </div>
        <span className="source-tag">{style.source}</span>
      </div>
      <dl className="style-specs">
        <div><dt>Spasi</dt><dd>{number(style.line_spacing)}x</dd></div>
        <div><dt>Indentasi</dt><dd>{number(style.first_line_indent_cm)} cm</dd></div>
        <div><dt>Margin</dt><dd>{number(margin.top_cm)} / {number(margin.right_cm)} / {number(margin.bottom_cm)} / {number(margin.left_cm)}</dd></div>
        <div><dt>Halaman</dt><dd>{number(style.page_width_cm)} x {number(style.page_height_cm)} cm</dd></div>
      </dl>
    </section>
  );
}
