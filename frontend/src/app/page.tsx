"use client";

import Link from "next/link";
import { useState } from "react";

import { DraftInputPanel } from "@/components/DraftInputPanel";
import { HealthBanner } from "@/components/HealthBanner";
import { ModeConfigBar } from "@/components/ModeConfigBar";
import { Phase3Workspace } from "@/components/Phase3Workspace";
import { TemplatePicker } from "@/components/TemplatePicker";
import { useFormatJob } from "@/hooks/use-format-job";
import { validateDraftFile, validateRawText } from "@/lib/validators";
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
  const [submitError, setSubmitError] = useState<string | null>(null);
  const formatJob = useFormatJob();

  const submitJob = async () => {
    setSubmitError(null);
    const hasFile = Boolean(draftFile);
    const draftValidation = hasFile ? validateDraftFile(draftFile) : validateRawText(rawText);
    if (!draftValidation.valid) {
      setSubmitError(draftValidation.message ?? "Lengkapi sumber tulisan terlebih dahulu.");
      return;
    }
    if (templateSource === "custom_upload" && !templateFile) {
      setSubmitError("Pilih template .docx terlebih dahulu.");
      return;
    }
    if (templateSource === "preset" && !presetId) {
      setSubmitError("Pilih preset dokumen terlebih dahulu.");
      return;
    }
    await formatJob.submit({ draftFile: draftFile ?? undefined, rawText: hasFile ? undefined : rawText, mode, templateSource, templateFile: templateFile ?? undefined, presetId: presetId || undefined, language, documentType });
  };

  return (
    <main className="app-shell">
      <header className="site-header">
        <Link className="brand-lockup" href="/" aria-label="TataNaskah, kembali ke meja kerja">
          <span className="brand-name">TataNaskah</span>
          <span className="brand-note">meja kerja dokumen</span>
        </Link>
        <div className="header-meta">
          <span className="header-label">Sesi tanpa arsip permanen</span>
          <HealthBanner />
        </div>
      </header>

      <section className="masthead" aria-labelledby="page-title">
        <div className="masthead-copy">
          <p className="section-kicker">Ruang kerja editorial</p>
          <h1 id="page-title">Rapikan draf, pertahankan suara penulis.</h1>
          <p>Siapkan sumber tulisan, pilih acuan format, lalu periksa setiap perubahan sebelum dokumen akhir diunduh.</p>
        </div>
        <aside className="masthead-note" aria-label="Cara kerja TataNaskah">
          <p className="hero-index">01 / 03</p>
          <p>Mulai dari naskah mentah. TataNaskah bekerja sebagai meja penyunting, bukan penulis ulang.</p>
        </aside>
      </section>

      <nav className="workflow-nav" aria-label="Tahap alur kerja">
        <a href="#sumber">01 Sumber tulisan</a>
        <a href="#konfigurasi">02 Konfigurasi</a>
        <a href="#hasil">03 Periksa hasil</a>
      </nav>

      <div className="workspace-grid">
        <section id="sumber" className="editor-card" aria-label="Sumber dan acuan dokumen">
          <DraftInputPanel file={draftFile} rawText={rawText} onFileChange={(file) => { setDraftFile(file); if (file) setRawText(""); }} onRawTextChange={(text) => { setRawText(text); if (text) setDraftFile(null); }} />
        </section>
        <div className="workspace-side">
          <section className="editor-card" aria-label="Acuan format dokumen">
            <TemplatePicker source={templateSource} customFile={templateFile} presetId={presetId} onSourceChange={(source) => { setTemplateSource(source); if (source !== "custom_upload") { setTemplateFile(null); setTemplateStyle(null); } }} onCustomFileChange={(file, style) => { setTemplateFile(file); setTemplateStyle(style); }} onPresetChange={setPresetId} />
          </section>
          <section id="konfigurasi" aria-label="Konfigurasi pemrosesan">
            <ModeConfigBar mode={mode} documentType={documentType} language={language} onModeChange={setMode} onDocumentTypeChange={setDocumentType} onLanguageChange={setLanguage} />
          </section>
        </div>
      </div>

      <section className="submit-bar" aria-label="Ringkasan konfigurasi">
        <div className="submit-copy">
          <strong>Siap untuk diproses?</strong>
          <span>Periksa pilihan Anda sebelum memulai.</span>
          {templateStyle && <span className="sr-only">Template telah diperiksa.</span>}
          {submitError && <span className="inline-error" role="alert">{submitError}</span>}
        </div>
        <button type="button" onClick={() => void submitJob()} disabled={formatJob.submitting} className="primary-button">
          {formatJob.submitting ? "Menyiapkan dokumen..." : "Rapikan Dokumen Sekarang"}
        </button>
      </section>

      <section id="hasil" aria-label="Hasil pemrosesan">
        <Phase3Workspace job={formatJob.job} submitting={formatJob.submitting} loadingBlob={formatJob.loadingBlob} blob={formatJob.blob} error={formatJob.error} onLoadBlob={formatJob.loadBlob} onDelete={formatJob.removeSession} />
      </section>

      <footer className="footer-note">File draf, template, dan hasil hanya disimpan sementara untuk proses ini. Sesi akan dihapus setelah unduhan atau masa simpan berakhir.</footer>
    </main>
  );
}
