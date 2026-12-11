"use client";

import React, { useEffect, useRef, useState } from "react";

import { StyleBadgeCard } from "@/components/StyleBadgeCard";
import { getPresets } from "@/lib/api-client";
import { useTemplateInspect } from "@/hooks/use-template-inspect";
import { validateTemplateFile } from "@/lib/validators";
import type { PresetSummary, StyleSpec, TemplateSource } from "@/types/api";

interface TemplatePickerProps {
  source: TemplateSource;
  customFile: File | null;
  presetId: string;
  onSourceChange: (source: TemplateSource) => void;
  onCustomFileChange: (file: File | null, style: StyleSpec | null) => void;
  onPresetChange: (presetId: string) => void;
}

const options: Array<{ value: TemplateSource; title: string; description: string }> = [
  { value: "custom_upload", title: "Unggah template sendiri", description: "Gunakan aturan format dari file .docx Anda." },
  { value: "preset", title: "Pilih preset bawaan", description: "Mulai dari format yang sudah disiapkan." },
  { value: "auto_infer", title: "Tanpa template", description: "Sistem membaca gaya dominan dari draf Anda." },
];

export function TemplatePicker({ source, customFile, presetId, onSourceChange, onCustomFileChange, onPresetChange }: TemplatePickerProps) {
  const [presets, setPresets] = useState<PresetSummary[]>([]);
  const [presetState, setPresetState] = useState<"loading" | "ready" | "error">("loading");
  const [fileError, setFileError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const inspection = useTemplateInspect();

  useEffect(() => {
    let active = true;
    getPresets().then((items) => { if (active) { setPresets(items); setPresetState("ready"); } }).catch(() => { if (active) setPresetState("error"); });
    return () => { active = false; };
  }, []);

  const chooseCustom = async (file: File | undefined) => {
    if (!file) return;
    const validation = validateTemplateFile(file);
    if (!validation.valid) { setFileError(validation.message ?? "Template tidak valid."); return; }
    setFileError(null);
    onCustomFileChange(file, null);
    const inspectedStyle = await inspection.inspect(file);
    if (inspectedStyle) onCustomFileChange(file, inspectedStyle);
  };

  const clearCustom = () => {
    if (inputRef.current) inputRef.current.value = "";
    inspection.reset();
    onCustomFileChange(null, null);
  };

  const selectedPreset = presets.find((preset) => preset.id === presetId);

  return (
    <div>
      <div className="card-heading">
        <p className="section-kicker">Acuan Format Naskah</p>
        <h2 id="template-title">Pilih gaya tujuan</h2>
        <p>Gunakan pedoman sendiri, preset, atau gaya dominan dari naskah.</p>
      </div>

      <fieldset>
        <legend className="sr-only">Sumber template</legend>
        <div className="template-options">
          {options.map((option) => (
            <label key={option.value} className="template-option">
              <input type="radio" name="template_source" value={option.value} checked={source === option.value} onChange={() => onSourceChange(option.value)} />
              <span><span className="template-option-title">{option.title}</span><span className="template-option-copy">{option.description}</span></span>
            </label>
          ))}
        </div>
      </fieldset>

      {source === "custom_upload" && <div className="template-detail">
        <input ref={inputRef} id="template-file" name="template_file" type="file" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" className="sr-only" onChange={(event) => chooseCustom(event.target.files?.[0])} />
        {customFile ? <div className="file-summary"><span className="min-w-0 truncate text-sm text-ink">{customFile.name}</span><button type="button" onClick={clearCustom} className="secondary-button">Ganti</button></div> : <label htmlFor="template-file" role="button" tabIndex={0} aria-label="Pilih template DOCX" onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); inputRef.current?.click(); } }} className="dropzone !min-h-32"><span className="dropzone-title !mt-0">Pilih template .docx</span><span className="dropzone-note">Maksimal 10 MB</span></label>}
        {inspection.loading && <p className="mt-3 text-sm text-secondary" role="status">Membaca gaya template...</p>}
        {(fileError || inspection.error) && <p className="inline-error" role="alert">{fileError ?? inspection.error}</p>}
        {inspection.style && <StyleBadgeCard style={inspection.style} label="Gaya template terdeteksi" />}
      </div>}

      {source === "preset" && <div className="template-detail">
        <label htmlFor="preset-id" className="field-label">Preset dokumen</label>
        {presetState === "loading" && <p className="text-sm text-secondary" role="status">Memuat preset...</p>}
        {presetState === "error" && <p className="inline-error" role="alert">Preset belum dapat dimuat.</p>}
        {presetState === "ready" && <select id="preset-id" name="preset_id" value={presetId} onChange={(event) => onPresetChange(event.target.value)} className="field-select"><option value="" disabled>Pilih preset</option>{presets.map((preset) => <option key={preset.id} value={preset.id}>{preset.name}</option>)}</select>}
        {selectedPreset && <StyleBadgeCard style={selectedPreset.summary} label="Ringkasan preset" />}
      </div>}

      {source === "auto_infer" && <p className="infer-note">Sistem akan membaca gaya dominan dari draf Anda dan menyeragamkan bagian yang tidak konsisten.</p>}
    </div>
  );
}
