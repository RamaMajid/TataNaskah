"use client";

import React, { useEffect, useRef, useState } from "react";

import { getPresets } from "@/lib/api-client";
import { validateTemplateFile } from "@/lib/validators";
import type { PresetSummary, StyleSpec, TemplateSource } from "@/types/api";
import { useTemplateInspect } from "@/hooks/use-template-inspect";
import { StyleBadgeCard } from "@/components/StyleBadgeCard";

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
    <section className="border border-border bg-surface p-5 sm:p-6" aria-labelledby="template-title">
      <div className="mb-5"><p className="font-mono text-[11px] uppercase tracking-[0.14em] text-primary">Acuan format</p><h2 id="template-title" className="mt-1 text-xl font-semibold tracking-tight text-ink">Pilih gaya tujuan</h2></div>
      <fieldset>
        <legend className="sr-only">Sumber template</legend>
        <div className="space-y-2">
          {options.map((option) => (
            <label key={option.value} className={`flex cursor-pointer gap-3 border p-4 ${source === option.value ? "border-primary bg-primary-soft" : "border-border hover:border-[#93c5fd]"}`}>
              <input type="radio" name="template_source" value={option.value} checked={source === option.value} onChange={() => onSourceChange(option.value)} className="mt-1 accent-[var(--primary)]" />
              <span><span className="block text-sm font-semibold text-ink">{option.title}</span><span className="mt-1 block text-xs leading-5 text-secondary">{option.description}</span></span>
            </label>
          ))}
        </div>
      </fieldset>

      {source === "custom_upload" && <div className="mt-4 space-y-3">
        <input ref={inputRef} id="template-file" name="template_file" type="file" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" className="sr-only" onChange={(event) => chooseCustom(event.target.files?.[0])} />
        {customFile ? <div className="flex flex-wrap items-center justify-between gap-3 border border-border p-3"><span className="min-w-0 truncate text-sm text-ink">{customFile.name}</span><button type="button" onClick={clearCustom} className="min-h-11 border border-border px-3 text-sm font-semibold text-secondary hover:text-ink">Ganti</button></div> : <label htmlFor="template-file" className="flex min-h-24 cursor-pointer items-center justify-center border border-dashed border-[#a8a29e] bg-[var(--bg-subtle)] px-4 text-center text-sm font-semibold text-ink hover:border-primary hover:bg-primary-soft">Pilih template .docx, maksimal 10 MB</label>}
        {inspection.loading && <p className="text-sm text-secondary" role="status">Membaca gaya template...</p>}
        {(fileError || inspection.error) && <p className="text-sm font-medium text-[#b91c1c]" role="alert">{fileError ?? inspection.error}</p>}
        {inspection.style && <StyleBadgeCard style={inspection.style} label="Gaya template terdeteksi" />}
      </div>}

      {source === "preset" && <div className="mt-4 space-y-3">
        <label htmlFor="preset-id" className="block text-sm font-semibold text-ink">Preset dokumen</label>
        {presetState === "loading" && <p className="text-sm text-secondary" role="status">Memuat preset...</p>}
        {presetState === "error" && <p className="text-sm font-medium text-[#b91c1c]" role="alert">Preset belum dapat dimuat.</p>}
        {presetState === "ready" && <select id="preset-id" name="preset_id" value={presetId} onChange={(event) => onPresetChange(event.target.value)} className="min-h-12 w-full border border-border bg-surface px-3 text-sm text-ink"><option value="" disabled>Pilih preset</option>{presets.map((preset) => <option key={preset.id} value={preset.id}>{preset.name}</option>)}</select>}
        {selectedPreset && <StyleBadgeCard style={selectedPreset.summary} label="Ringkasan preset" />}
      </div>}

      {source === "auto_infer" && <p className="mt-4 border-l-2 border-primary bg-[var(--bg-subtle)] p-4 text-sm leading-6 text-secondary">Sistem akan membaca gaya dominan dari draf Anda dan menyeragamkan bagian yang tidak konsisten.</p>}
    </section>
  );
}
