"use client";

import React from "react";

import { TEMPLATE_FONT_FAMILIES, type DocumentType, type Language, type Mode, type TemplateStyleOptions } from "@/types/api";

interface ModeConfigBarProps {
  mode: Mode;
  documentType: DocumentType;
  language: Language;
  templateStyle: TemplateStyleOptions;
  onModeChange: (mode: Mode) => void;
  onDocumentTypeChange: (documentType: DocumentType) => void;
  onLanguageChange: (language: Language) => void;
  onTemplateStyleChange: (style: TemplateStyleOptions) => void;
}

const numberFields = [
  { key: "fontSizePt", name: "font_size_pt", label: "Ukuran font (pt)", min: 9, max: 18 },
  { key: "lineSpacing", name: "line_spacing", label: "Spasi baris", min: 1, max: 2.5 },
  { key: "marginTopCm", name: "margin_top_cm", label: "Margin atas (cm)", min: 1, max: 6 },
  { key: "marginRightCm", name: "margin_right_cm", label: "Margin kanan (cm)", min: 1, max: 6 },
  { key: "marginBottomCm", name: "margin_bottom_cm", label: "Margin bawah (cm)", min: 1, max: 6 },
  { key: "marginLeftCm", name: "margin_left_cm", label: "Margin kiri (cm)", min: 1, max: 6 },
] as const;

type NumberStyleKey = (typeof numberFields)[number]["key"];

const toNumber = (value: string): number | undefined => value === "" ? undefined : Number(value);

const modes: Array<{ value: Mode; label: string; note: string }> = [
  { value: "format_and_typo", label: "Format + Typo", note: "Rekomendasi" },
  { value: "format_only", label: "Format Template Saja", note: "Teks tetap utuh" },
  { value: "typo_only", label: "Perbaiki Typo Saja", note: "Layout draf dipertahankan" },
];

export function ModeConfigBar({ mode, documentType, language, templateStyle, onModeChange, onDocumentTypeChange, onLanguageChange, onTemplateStyleChange }: ModeConfigBarProps) {
  const controlsDisabled = mode === "typo_only";
  const updateNumber = (key: NumberStyleKey, value: string) => onTemplateStyleChange({ ...templateStyle, [key]: toNumber(value) });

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

      <fieldset className="style-controls" disabled={controlsDisabled} aria-describedby="style-controls-note">
        <legend className="field-label">Detail gaya dokumen</legend>
        <p id="style-controls-note" className="field-help">Kosongkan nilai untuk mempertahankan gaya sumber. Batas font 9-18 pt, spasi 1-2,5, margin 1-6 cm.</p>
        <div className="config-fields style-fields">
          <div>
            <label htmlFor="font-family" className="field-label">Jenis font</label>
            <select id="font-family" name="font_family" value={templateStyle.fontFamily ?? ""} onChange={(event) => onTemplateStyleChange({ ...templateStyle, fontFamily: event.target.value ? event.target.value as TemplateStyleOptions["fontFamily"] : undefined })} className="field-select">
              <option value="">Pertahankan dari sumber</option>
              {TEMPLATE_FONT_FAMILIES.map((font) => <option key={font} value={font}>{font}</option>)}
            </select>
          </div>
          {numberFields.map((field) => <div key={field.key}>
            <label htmlFor={field.key} className="field-label">{field.label}</label>
            <input id={field.key} name={field.name} type="number" inputMode="decimal" min={field.min} max={field.max} step="any" value={templateStyle[field.key] ?? ""} onChange={(event) => updateNumber(field.key, event.target.value)} className="field-select" placeholder="Pertahankan" />
          </div>)}
        </div>
        {controlsDisabled && <p className="field-help">Kontrol format tidak tersedia pada mode Perbaiki Typo Saja.</p>}
      </fieldset>
    </section>
  );
}
