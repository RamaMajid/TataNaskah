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
    <div>
      <div className="card-heading">
        <p className="section-kicker">Tahap 1</p>
        <h2 id="draft-title">Sumber tulisan</h2>
        <p>Mulai dari file dokumen atau tempel teks langsung.</p>
      </div>

      <div className="tab-list" role="tablist" aria-label="Sumber draf">
        <button type="button" role="tab" id="draft-tab-file" aria-controls="draft-panel-file" aria-selected={tab === "file"} tabIndex={tab === "file" ? 0 : -1} onClick={() => setTab("file")} className="tab-button">Unggah File</button>
        <button type="button" role="tab" id="draft-tab-text" aria-controls="draft-panel-text" aria-selected={tab === "text"} tabIndex={tab === "text" ? 0 : -1} onClick={() => setTab("text")} className="tab-button">Tempel Teks</button>
      </div>

      <div id="draft-panel-file" role="tabpanel" aria-labelledby="draft-tab-file" hidden={tab !== "file"} className="tab-panel">
        <input ref={inputRef} id="draft-file" name="draft_file" type="file" accept=".docx,.pdf,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" className="sr-only" onChange={(event) => acceptFile(event.target.files?.[0])} />
        {file ? (
          <div className="file-summary">
            <div className="min-w-0"><p className="truncate text-sm font-semibold text-ink">{file.name}</p><p>{(file.size / 1024 / 1024).toFixed(2)} MB</p></div>
            <button type="button" onClick={clearFile} className="secondary-button">Hapus file</button>
          </div>
        ) : (
          <label htmlFor="draft-file" role="button" tabIndex={0} aria-label="Pilih file draf DOCX atau PDF" onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); inputRef.current?.click(); } }} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); acceptFile(event.dataTransfer.files[0]); }} className="dropzone">
            <span className="dropzone-mark" aria-hidden="true">+</span>
            <span className="dropzone-title">Tarik file ke sini atau pilih dari perangkat</span>
            <span className="dropzone-note">.docx atau .pdf, maksimal 15 MB</span>
          </label>
        )}
      </div>

      <div id="draft-panel-text" role="tabpanel" aria-labelledby="draft-tab-text" hidden={tab !== "text"} className="tab-panel">
        <label htmlFor="raw-text" className="textarea-label">Teks draf</label>
        <textarea id="raw-text" name="raw_text" value={rawText} onChange={(event) => onRawTextChange(event.target.value)} rows={9} maxLength={150000} spellCheck className="draft-textarea" placeholder="Tempel teks draf Anda di sini..." aria-describedby="text-count" aria-invalid={rawText.length > 0 && !textResult.valid} />
        <div id="text-count" className="text-count"><span>{countWords(rawText)} kata</span><span>{rawText.length.toLocaleString("id-ID")} / 150.000 karakter</span></div>
      </div>
      {error && <p className="inline-error" role="alert">{error}</p>}
    </div>
  );
}
