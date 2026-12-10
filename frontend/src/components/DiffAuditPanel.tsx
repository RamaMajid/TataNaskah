"use client";

import { useMemo, useState } from "react";

import type { DiffItem } from "@/types/api";

interface DiffAuditPanelProps { diffItems: DiffItem[]; formattingSummary: string[]; }

export function DiffAuditPanel({ diffItems, formattingSummary }: DiffAuditPanelProps) {
  const [tab, setTab] = useState<"typo" | "format">("typo");
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => diffItems.filter((item) => `${item.original} ${item.corrected} ${item.reason}`.toLocaleLowerCase().includes(query.toLocaleLowerCase())), [diffItems, query]);
  return (
    <section className="border border-border bg-surface" aria-labelledby="audit-title">
      <div className="border-b border-border p-5"><p className="font-mono text-[11px] uppercase tracking-[0.14em] text-primary">Audit transparan</p><h2 id="audit-title" className="mt-1 text-lg font-semibold text-ink">Perubahan dokumen</h2></div>
      <div className="grid grid-cols-2 border-b border-border" role="tablist" aria-label="Jenis audit"><button type="button" role="tab" aria-selected={tab === "typo"} onClick={() => setTab("typo")} className={`min-h-12 border-b-2 px-3 text-sm font-semibold ${tab === "typo" ? "border-primary text-primary" : "border-transparent text-secondary"}`}>Koreksi Typo ({diffItems.length})</button><button type="button" role="tab" aria-selected={tab === "format"} onClick={() => setTab("format")} className={`min-h-12 border-b-2 px-3 text-sm font-semibold ${tab === "format" ? "border-primary text-primary" : "border-transparent text-secondary"}`}>Perubahan Format</button></div>
      <div className="p-5">
        {tab === "typo" ? <><label htmlFor="diff-search" className="sr-only">Cari perubahan</label><input id="diff-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari perubahan..." className="min-h-11 w-full border border-border px-3 text-sm text-ink placeholder:text-muted" />{filtered.length === 0 ? <p className="py-10 text-center text-sm text-muted">Belum ada koreksi yang cocok.</p> : <div className="mt-4 space-y-4">{filtered.map((item) => <article key={item.diff_id} className="border border-border p-4"><div className="flex items-center justify-between gap-3"><span className="bg-[var(--bg-subtle)] px-2 py-1 font-mono text-[11px] font-semibold text-secondary">{item.language.toUpperCase()}</span><span className="font-mono text-[11px] text-muted">{item.block_id}</span></div><p className="mt-3 bg-[var(--diff-del-bg)] p-3 font-serif text-sm leading-6 text-[var(--diff-del-text)]">{item.original}</p><p className="mt-2 bg-[var(--diff-add-bg)] p-3 font-serif text-sm leading-6 text-[var(--diff-add-text)]">{item.corrected}</p><p className="mt-3 text-xs leading-5 text-secondary">{item.reason}</p></article>)}</div>}</> : formattingSummary.length === 0 ? <p className="py-10 text-center text-sm text-muted">Belum ada ringkasan format.</p> : <ul className="space-y-3">{formattingSummary.map((item) => <li key={item} className="flex gap-3 text-sm leading-6 text-secondary"><span className="mt-2 h-2 w-2 shrink-0 bg-[#15803d]" aria-hidden="true" />{item}</li>)}</ul>}
      </div>
    </section>
  );
}
