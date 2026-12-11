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
    <section className="config-card" aria-labelledby="config-title">
      <div className="config-heading">
        <div>
          <p className="section-kicker">Aturan penyuntingan</p>
          <h2 id="config-title">Pilih pagar suara penulis</h2>
        </div>
        <p>Mode tetap mengikuti kontrak API.</p>
      </div>

      <fieldset className="mt-6">
        <legend className="field-label">Mode pemrosesan</legend>
        <div className="mode-options">
          {modes.map((item) => (
            <label key={item.value} className="mode-option">
              <input type="radio" name="mode" value={item.value} checked={mode === item.value} onChange={() => onModeChange(item.value)} />
              <span><span className="mode-option-title">{item.label}</span><span className="mode-option-copy">{item.note}</span></span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="config-fields">
        <div>
          <label htmlFor="document-type" className="field-label">Jenis dokumen</label>
          <select id="document-type" name="document_type" value={documentType} onChange={(event) => onDocumentTypeChange(event.target.value as DocumentType)} className="field-select">
            <option value="skripsi">Skripsi / Tesis</option>
            <option value="jurnal">Jurnal Ilmiah</option>
            <option value="umum">Penulisan Umum</option>
          </select>
        </div>
        <div>
          <label htmlFor="language" className="field-label">Bahasa pemeriksaan</label>
          <select id="language" name="language" value={language} onChange={(event) => onLanguageChange(event.target.value as Language)} className="field-select">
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
