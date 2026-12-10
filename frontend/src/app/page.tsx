"use client";

import { useState } from "react";

import { DraftInputPanel } from "@/components/DraftInputPanel";
import { Phase3Workspace } from "@/components/Phase3Workspace";
import { useFormatJob } from "@/hooks/use-format-job";
import { validateDraftFile, validateRawText } from "@/lib/validators";
import { HealthBanner } from "@/components/HealthBanner";
import { ModeConfigBar } from "@/components/ModeConfigBar";
import { TemplatePicker } from "@/components/TemplatePicker";
import type { DocumentType, Language, Mode, StyleSpec, TemplateSource } from "@/types/api";

export default function HomePage() {
  const [draftFile, setDraftFile] = useState<File | null>(null);
  const [rawText, setRawText] = useState("");
  const [templateSource, setTemplateSource] = useState<TemplateSource>("auto_infer");
  const [templateFile, setTemplateFile] = useState<File | null>(null);
  const [templateStyle, setTemplateStyle] = useState<StyleSpec | null>(null);
  const [presetId, setPresetId] = useState("");
  const [mode, setMode] = useState<Mode>("format_and_typo");
  const [documentType, setDocumentType] = useState<DocumentType>("umum");
  const [language, setLanguage] = useState<Language>("auto");
  const formatJob = useFormatJob();

  const submitJob = async () => {
    const hasFile = Boolean(draftFile);
    const draftValidation = hasFile ? validateDraftFile(draftFile) : validateRawText(rawText);
    if (!draftValidation.valid) return;
    if (templateSource === "custom_upload" && !templateFile) return;
    if (templateSource === "preset" && !presetId) return;
    await formatJob.submit({ draftFile: draftFile ?? undefined, rawText: hasFile ? undefined : rawText, mode, templateSource, templateFile: templateFile ?? undefined, presetId: presetId || undefined, language, documentType });
  };

  return (
    <main className="min-h-screen px-5 py-6 sm:px-8 lg:px-12">
      <div className="mx-auto max-w-7xl">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-5">
          <div><p className="text-sm font-semibold tracking-tight text-ink">TataNaskah</p><p className="mt-1 text-xs text-muted">meja kerja dokumen</p></div>
          <HealthBanner />
        </header>

        <section className="py-12 lg:py-16" aria-labelledby="page-title">
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-primary">Ruang kerja editorial</p>
          <h1 id="page-title" className="mt-4 max-w-3xl font-serif text-4xl leading-[1.08] tracking-tight text-ink sm:text-6xl">Rapikan draf, pertahankan suara penulis.</h1>
          <p className="mt-5 max-w-2xl text-base leading-8 text-secondary sm:text-lg">Siapkan sumber tulisan dan acuan format. Setiap perubahan akan dapat diperiksa sebelum file akhir diunduh.</p>
        </section>

        <div className="grid gap-6 lg:grid-cols-2">
          <DraftInputPanel file={draftFile} rawText={rawText} onFileChange={(file) => { setDraftFile(file); if (file) setRawText(""); }} onRawTextChange={(text) => { setRawText(text); if (text) setDraftFile(null); }} />
          <TemplatePicker source={templateSource} customFile={templateFile} presetId={presetId} onSourceChange={(source) => { setTemplateSource(source); if (source !== "custom_upload") { setTemplateFile(null); setTemplateStyle(null); } }} onCustomFileChange={(file, style) => { setTemplateFile(file); setTemplateStyle(style); }} onPresetChange={setPresetId} />
        </div>

        <div className="mt-6"><ModeConfigBar mode={mode} documentType={documentType} language={language} onModeChange={setMode} onDocumentTypeChange={setDocumentType} onLanguageChange={setLanguage} /></div>

        <section className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-border py-6" aria-label="Ringkasan konfigurasi">
          <div className="text-sm text-secondary"><span className="font-semibold text-ink">Siap untuk diproses?</span><span className="ml-2">Periksa pilihan Anda sebelum memulai.</span>{templateStyle && <span className="sr-only">Template telah diperiksa.</span>}</div>
          <button type="button" onClick={() => void submitJob()} disabled={formatJob.submitting} className="min-h-12 bg-primary px-5 text-sm font-semibold text-white hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60">{formatJob.submitting ? "Menyiapkan dokumen..." : "Rapikan Dokumen Sekarang"}</button>
        </section>
        <Phase3Workspace job={formatJob.job} submitting={formatJob.submitting} loadingBlob={formatJob.loadingBlob} blob={formatJob.blob} error={formatJob.error} onLoadBlob={formatJob.loadBlob} onDelete={formatJob.removeSession} />
      </div>
    </main>
  );
}
