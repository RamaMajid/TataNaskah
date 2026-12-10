"use client";

import React from "react";

import type { DocumentType, Language, Mode } from "@/types/api";

interface ModeConfigBarProps {
  mode: Mode;
  documentType: DocumentType;
  language: Language;
  onModeChange: (mode: Mode) => void;
  onDocumentTypeChange: (documentType: DocumentType) => void;
  onLanguageChange: (language: Language) => void;
}

const modes: Array<{ value: Mode; label: string; note: string }> = [
  { value: "format_and_typo", label: "Format + Typo", note: "Rekomendasi" },
  { value: "format_only", label: "Format Template Saja", note: "Teks tetap utuh" },
  { value: "typo_only", label: "Perbaiki Typo Saja", note: "Layout draf dipertahankan" },
];

export function ModeConfigBar({ mode, documentType, language, onModeChange, onDocumentTypeChange, onLanguageChange }: ModeConfigBarProps) {
  return (
    <section className="border border-border bg-surface p-5 sm:p-6" aria-labelledby="config-title">
      <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-primary">Tahap 2</p>
          <h2 id="config-title" className="mt-1 text-xl font-semibold tracking-tight text-ink">Atur cara dokumen diproses</h2>
        </div>
        <p className="text-xs text-muted">Pilihan ini dikirim bersama draf Anda.</p>
      </div>

      <fieldset>
        <legend className="mb-3 text-sm font-semibold text-ink">Mode pemrosesan</legend>
        <div className="grid gap-2 lg:grid-cols-3">
          {modes.map((item) => (
            <label key={item.value} className={`flex min-h-12 cursor-pointer items-start gap-3 border p-3 transition-colors ${mode === item.value ? "border-primary bg-primary-soft" : "border-border hover:border-[#93c5fd]"}`}>
              <input className="mt-1 accent-[var(--primary)]" type="radio" name="mode" value={item.value} checked={mode === item.value} onChange={() => onModeChange(item.value)} />
              <span><span className="block text-sm font-semibold text-ink">{item.label}</span><span className="mt-1 block text-xs text-secondary">{item.note}</span></span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="mt-6 grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="document-type" className="mb-2 block text-sm font-semibold text-ink">Jenis dokumen</label>
          <select id="document-type" name="document_type" value={documentType} onChange={(event) => onDocumentTypeChange(event.target.value as DocumentType)} className="min-h-12 w-full border border-border bg-surface px-3 text-sm text-ink">
            <option value="skripsi">Skripsi / Tesis</option>
            <option value="jurnal">Jurnal Ilmiah</option>
            <option value="umum">Penulisan Umum</option>
          </select>
        </div>
        <div>
          <label htmlFor="language" className="mb-2 block text-sm font-semibold text-ink">Bahasa pemeriksaan</label>
          <select id="language" name="language" value={language} onChange={(event) => onLanguageChange(event.target.value as Language)} className="min-h-12 w-full border border-border bg-surface px-3 text-sm text-ink">
            <option value="auto">Deteksi Otomatis</option>
            <option value="id">Bahasa Indonesia</option>
            <option value="en">English</option>
            <option value="mixed">Campuran ID + EN</option>
          </select>
        </div>
      </div>
    </section>
  );
}
