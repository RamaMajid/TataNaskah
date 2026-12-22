"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";

import { DraftInputPanel } from "@/components/DraftInputPanel";
import { HealthBanner } from "@/components/HealthBanner";
import { ModeConfigBar } from "@/components/ModeConfigBar";
import { Phase3Workspace } from "@/components/Phase3Workspace";
import { TemplatePicker } from "@/components/TemplatePicker";
import { useFormatJob } from "@/hooks/use-format-job";
import { countWords, validateDraftFile, validateRawText } from "@/lib/validators";
import type { DocumentType, Language, Mode, TemplateSource, TemplateStyleOptions } from "@/types/api";

const steps = [
  { number: 1, label: "Siapkan Sumber", title: "Siapkan sumber tulisan", description: "Tempel draf, unggah berkas, atau buka contoh naskah.", target: "sumber" },
  { number: 2, label: "Acuan Format", title: "Pilih acuan format", description: "Tetapkan pedoman tata tulis dan pagar pelindung suara penulis.", target: "konfigurasi" },
  { number: 3, label: "Periksa & Unduh", title: "Periksa setiap perubahan & unduh", description: "Tinjau revisi satu per satu sebelum mengunduh dokumen akhir.", target: "hasil" },
] as const;

export default function HomePage() {
  const [draftFile, setDraftFile] = useState<File | null>(null);
  const [rawText, setRawText] = useState("");
  const [templateSource, setTemplateSource] = useState<TemplateSource>("auto_infer");
  const [templateFile, setTemplateFile] = useState<File | null>(null);
  const [presetId, setPresetId] = useState("");
  const [mode, setMode] = useState<Mode>("format_and_typo");
  const [documentType, setDocumentType] = useState<DocumentType>("umum");
  const [language, setLanguage] = useState<Language>("auto");
  const [templateStyle, setTemplateStyle] = useState<TemplateStyleOptions>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [activeStep, setActiveStep] = useState(1);
  const formatJob = useFormatJob();

  const goToStep = (step: number) => {
    setActiveStep(step);
    window.requestAnimationFrame(() => document.getElementById("ruang-kerja")?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  const resetWorkspace = () => {
    formatJob.reset();
    setDraftFile(null);
    setRawText("");
    setSubmitError(null);
    goToStep(1);
  };

  const submitJob = async () => {
    setSubmitError(null);
    const hasFile = Boolean(draftFile);
    const draftValidation = hasFile ? validateDraftFile(draftFile) : validateRawText(rawText);
    if (!draftValidation.valid) {
      setSubmitError(draftValidation.message ?? "Lengkapi sumber tulisan terlebih dahulu.");
      setActiveStep(1);
      return;
    }
    if (templateSource === "custom_upload" && !templateFile) {
      setSubmitError("Pilih template .docx terlebih dahulu.");
      setActiveStep(2);
      return;
    }
    if (templateSource === "preset" && !presetId) {
      setSubmitError("Pilih preset dokumen terlebih dahulu.");
      setActiveStep(2);
      return;
    }
    const styleInputs = document.querySelectorAll<HTMLInputElement>(".style-controls input");
    if (mode !== "typo_only" && Array.from(styleInputs).some((input) => !input.reportValidity())) return;
    await formatJob.submit({ draftFile: draftFile ?? undefined, rawText: hasFile ? undefined : rawText, mode, templateSource, templateFile: templateFile ?? undefined, presetId: presetId || undefined, language, documentType, templateStyle: mode === "typo_only" ? undefined : templateStyle });
    setActiveStep(3);
    window.requestAnimationFrame(() => document.getElementById("hasil")?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  const words = countWords(rawText);
  const paragraphs = rawText.trim() ? rawText.trim().split(/\n\s*\n/u).filter(Boolean).length : 0;

  return (
    <>
      <a className="skip-link" href="#ruang-kerja">Langsung ke ruang kerja editorial</a>
      <header className="site-header" id="atas">
        <div className="container header-inner">
          <Link className="brand-link" href="#atas" aria-label="Tatanaskah Beranda">
            <Image src="/brand/tatanaskah-horizontal.svg" alt="Tatanaskah" width={188} height={50} priority />
          </Link>
          <nav className="site-nav" aria-label="Navigasi utama">
            <a href="#alur-kerja">Alur Kerja</a>
            <a href="#ruang-kerja">Ruang Kerja</a>
            <a href="#prinsip">Prinsip</a>
          </nav>
          <a className="btn btn-primary btn-sm" href="#ruang-kerja">Mulai Merapikan</a>
        </div>
      </header>

      <main>
        <section className="hero" aria-labelledby="hero-headline">
          <div className="container hero-inner">
            <div className="eyebrow-badge"><span className="eyebrow-dot" aria-hidden="true" /><span>Ruang kerja editorial</span></div>
            <h1 id="hero-headline" className="hero-title">Rapikan draf, pertahankan suara penulis.</h1>
            <p className="hero-sub">Siapkan sumber tulisan, pilih acuan format, lalu periksa setiap perubahan sebelum dokumen akhir diunduh.</p>
            <ol className="workflow-rail" id="alur-kerja" aria-label="Ringkasan tiga langkah kerja">
              {steps.map((step) => (
                <li key={step.number}>
                  <button type="button" className={`rail-card${activeStep === step.number ? " is-active" : ""}`} onClick={() => goToStep(step.number)}>
                    <span className="rail-num">0{step.number}</span>
                    <span className="rail-content"><strong>{step.title}</strong><span>{step.description}</span></span>
                  </button>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="workspace-section" id="ruang-kerja" aria-labelledby="workspace-heading">
          <div className="container">
            <div className="workspace-frame">
              <div className="workspace-bar">
                <div className="stepper" role="tablist" aria-label="Tahap penyuntingan naskah">
                  {steps.map((step, index) => (
                    <span key={step.number} className="step-wrap">
                      <button type="button" role="tab" id={`step-tab-${step.number}`} aria-selected={activeStep === step.number} aria-controls={`panel-step-${step.number}`} className="step-tab" onClick={() => goToStep(step.number)}>
                        <span className="step-index">{step.number}</span><span className="step-label">{step.label}</span>
                      </button>
                      {index < steps.length - 1 && <span className="step-divider" aria-hidden="true" />}
                    </span>
                  ))}
                </div>
                <div className="workspace-metrics" aria-live="polite"><span>{words} kata</span><span className="sep" aria-hidden="true">·</span><span>{paragraphs} paragraf</span><span className="sep" aria-hidden="true">·</span><span className="voice-pill">Suara penulis terjaga</span></div>
              </div>

              <h2 id="workspace-heading" className="sr-only">Lembaran ruang kerja editorial Tatanaskah</h2>

              <div id="panel-step-1" role="tabpanel" aria-labelledby="step-tab-1" hidden={activeStep !== 1} className="step-panel">
                <DraftInputPanel file={draftFile} rawText={rawText} onFileChange={(file) => { setDraftFile(file); if (file) setRawText(""); }} onRawTextChange={(text) => { setRawText(text); if (text) setDraftFile(null); }} />
                <div className="panel-footer"><p className="footer-hint">Draf diproses sementara; kosakata dan struktur argumen Anda tetap utuh.</p><button type="button" className="btn btn-primary" onClick={() => goToStep(2)}>Lanjut: Pilih Acuan Format</button></div>
              </div>

              <div id="panel-step-2" role="tabpanel" aria-labelledby="step-tab-2" hidden={activeStep !== 2} className="step-panel">
                <div className="panel-intro"><div><span className="folio-kicker">Tahap 02 · Kalibrasi Editorial</span><h3 className="panel-title">Pilih acuan format &amp; pagar suara penulis</h3></div><p className="panel-desc">Tentukan standar penulisan tanpa mengorbankan gaya khas Anda.</p></div>
                <div className="format-grid"><section className="format-fieldset"><TemplatePicker source={templateSource} customFile={templateFile} presetId={presetId} onSourceChange={(source) => { setTemplateSource(source); if (source !== "custom_upload") setTemplateFile(null); }} onCustomFileChange={(file) => { setTemplateFile(file); }} onPresetChange={setPresetId} /></section><section className="format-fieldset"><ModeConfigBar mode={mode} documentType={documentType} language={language} templateStyle={templateStyle} onModeChange={setMode} onDocumentTypeChange={setDocumentType} onLanguageChange={setLanguage} onTemplateStyleChange={setTemplateStyle} /></section></div>
                <div className="panel-footer"><button type="button" className="btn btn-outline" onClick={() => goToStep(1)}>Kembali ke Sumber</button><button type="button" className="btn btn-primary" onClick={() => void submitJob()} disabled={formatJob.submitting}>{formatJob.submitting ? "Menyiapkan dokumen..." : "Periksa Setiap Perubahan"}</button></div>
              </div>

              <div id="panel-step-3" role="tabpanel" aria-labelledby="step-tab-3" hidden={activeStep !== 3} className="step-panel"><Phase3Workspace sourceText={rawText} job={formatJob.job} submitting={formatJob.submitting} loadingBlob={formatJob.loadingBlob} applyingDecisions={formatJob.applyingDecisions} blob={formatJob.blob} error={formatJob.error} estimatedSeconds={formatJob.estimatedSeconds} onLoadBlob={formatJob.loadBlob} onDecisionChange={formatJob.updateDecision} onDelete={formatJob.removeSession} onReset={resetWorkspace} /></div>
            </div>
            {submitError && <p className="inline-error workspace-error" role="alert">{submitError}</p>}
          </div>
        </section>

        <section className="principles-section" id="prinsip" aria-labelledby="prinsip-title">
          <div className="container"><div className="principles-head"><span className="folio-kicker">Prinsip Tatanaskah</span><h2 id="prinsip-title">Dirancang seperti meja kerja editor, bukan generator teks generik.</h2></div><div className="principles-grid"><article className="principle-card"><span className="principle-num">I</span><h3>Otentisitas suara tetap utama</h3><p>Pilihan kata, irama kalimat, dan argumen khas penulis tidak pernah dihapus. Tatanaskah bekerja pada disiplin tata tulis agar tulisan terbaca lebih jernih.</p></article><article className="principle-card"><span className="principle-num">II</span><h3>Setiap koreksi dapat dipertanggungjawabkan</h3><p>Tidak ada perubahan tersembunyi. Setiap tanda revisi muncul dengan alasan editorial dan kendali untuk menerima atau menolak.</p></article><article className="principle-card"><span className="principle-num">III</span><h3>Kenyamanan baca layaknya lembaran cetak</h3><p>Permukaan krem hangat, tinta espresso, dan tipografi Newsreader menjaga ketenangan mata saat menyunting draf panjang.</p></article></div></div>
        </section>
      </main>

      <footer className="site-footer"><div className="container footer-inner"><div className="footer-brand"><Image src="/brand/tatanaskah-horizontal.svg" alt="Tatanaskah" width={150} height={40} /><p>Ruang kerja editorial untuk merapikan draf tanpa menghilangkan suara penulis.</p></div><div className="footer-links"><a href="#alur-kerja">Alur 3 Langkah</a><a href="#ruang-kerja">Ruang Kerja</a><a href="#prinsip">Prinsip</a></div><div className="footer-health"><HealthBanner /></div></div></footer>
    </>
  );
}
