"use client";

import React, { useRef, useState } from "react";

import { countWords, validateDraftFile, validateRawText } from "@/lib/validators";

interface DraftInputPanelProps {
  file: File | null;
  rawText: string;
  onFileChange: (file: File | null) => void;
  onRawTextChange: (text: string) => void;
}

type Tab = "file" | "text";

export function DraftInputPanel({ file, rawText, onFileChange, onRawTextChange }: DraftInputPanelProps) {
  const [tab, setTab] = useState<Tab>(file ? "file" : "text");
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const acceptFile = (candidate: File | undefined) => {
    if (!candidate) return;
    const result = validateDraftFile(candidate);
    if (!result.valid) {
      setError(result.message ?? "File draf tidak valid.");
      return;
    }
    setError(null);
    onFileChange(candidate);
    setTab("file");
  };

  const clearFile = () => {
    onFileChange(null);
    if (inputRef.current) inputRef.current.value = "";
  };

  const textResult = validateRawText(rawText);

  return (
    <section className="border border-border bg-surface p-5 sm:p-6" aria-labelledby="draft-title">
      <div className="mb-5">
        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-primary">Tahap 1</p>
        <h2 id="draft-title" className="mt-1 text-xl font-semibold tracking-tight text-ink">Sumber tulisan</h2>
        <p className="mt-2 text-sm leading-6 text-secondary">Mulai dari file dokumen atau tempel teks langsung.</p>
      </div>

      <div className="grid grid-cols-2 border-b border-border" role="tablist" aria-label="Sumber draf">
        <button type="button" role="tab" aria-selected={tab === "file"} onClick={() => setTab("file")} className={`min-h-12 border-b-2 px-3 text-sm font-semibold ${tab === "file" ? "border-primary text-primary" : "border-transparent text-secondary hover:text-ink"}`}>Unggah File</button>
        <button type="button" role="tab" aria-selected={tab === "text"} onClick={() => setTab("text")} className={`min-h-12 border-b-2 px-3 text-sm font-semibold ${tab === "text" ? "border-primary text-primary" : "border-transparent text-secondary hover:text-ink"}`}>Tempel Teks</button>
      </div>

      {tab === "file" ? (
        <div className="pt-5">
          <input ref={inputRef} id="draft-file" name="draft_file" type="file" accept=".docx,.pdf,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" className="sr-only" onChange={(event) => acceptFile(event.target.files?.[0])} />
          {file ? (
            <div className="flex flex-wrap items-center justify-between gap-4 border border-[#bfdbfe] bg-primary-soft p-4">
              <div className="min-w-0"><p className="truncate text-sm font-semibold text-ink">{file.name}</p><p className="mt-1 font-mono text-xs text-secondary">{(file.size / 1024 / 1024).toFixed(2)} MB</p></div>
              <button type="button" onClick={clearFile} className="min-h-11 border border-border bg-surface px-4 text-sm font-semibold text-secondary hover:border-[#93c5fd] hover:text-ink">Hapus file</button>
            </div>
          ) : (
            <label htmlFor="draft-file" onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); acceptFile(event.dataTransfer.files[0]); }} className="flex min-h-40 cursor-pointer flex-col items-center justify-center border border-dashed border-[#a8a29e] bg-[var(--bg-subtle)] px-5 text-center hover:border-primary hover:bg-primary-soft">
              <span className="text-sm font-semibold text-ink">Tarik file ke sini atau pilih dari perangkat</span>
              <span className="mt-2 text-xs text-secondary">.docx atau .pdf, maksimal 15 MB</span>
            </label>
          )}
        </div>
      ) : (
        <div className="pt-5">
          <label htmlFor="raw-text" className="mb-2 block text-sm font-semibold text-ink">Teks draf</label>
          <textarea id="raw-text" name="raw_text" value={rawText} onChange={(event) => onRawTextChange(event.target.value)} rows={9} maxLength={150000} spellCheck className="w-full resize-y border border-border bg-surface p-4 font-serif text-base leading-7 text-ink placeholder:text-muted" placeholder="Tempel teks draf Anda di sini..." aria-describedby="text-count" aria-invalid={rawText.length > 0 && !textResult.valid} />
          <div id="text-count" className="mt-2 flex flex-wrap justify-between gap-2 font-mono text-xs text-muted"><span>{countWords(rawText)} kata</span><span>{rawText.length.toLocaleString("id-ID")} / 150.000 karakter</span></div>
        </div>
      )}
      {error && <p className="mt-3 text-sm font-medium text-[#b91c1c]" role="alert">{error}</p>}
    </section>
  );
}
