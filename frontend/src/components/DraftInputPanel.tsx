"use client";

import React, { useRef, useState } from "react";

import { SAMPLE_DRAFTS, type SampleDraftId } from "@/lib/samples";
import { countWords, validateDraftFile, validateRawText } from "@/lib/validators";

interface DraftInputPanelProps {
  file: File | null;
  rawText: string;
  onFileChange: (file: File | null) => void;
  onRawTextChange: (text: string) => void;
}

type Tab = "file" | "text";

const samples: Array<{ id: SampleDraftId; label: string }> = [
  { id: "esai", label: "Esai Literasi" },
  { id: "riset", label: "Abstrak Riset" },
  { id: "opini", label: "Opini Editorial" },
];

export function DraftInputPanel({ file, rawText, onFileChange, onRawTextChange }: DraftInputPanelProps) {
  const [tab, setTab] = useState<Tab>(file ? "file" : "text");
  const [error, setError] = useState<string | null>(null);
  const [selectedSample, setSelectedSample] = useState<SampleDraftId>("esai");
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

  const chooseSample = (id: SampleDraftId) => {
    setSelectedSample(id);
    onRawTextChange(SAMPLE_DRAFTS[id].body);
    setTab("text");
  };

  const textResult = validateRawText(rawText);

  return (
    <div>
      <div className="panel-intro"><div><span className="folio-kicker">Tahap 01 · Sumber Naskah</span><h3 className="panel-title">Siapkan sumber tulisan Anda</h3></div><div className="source-actions"><div className="sample-group" role="group" aria-label="Pilih contoh naskah">{samples.map((sample) => <button key={sample.id} type="button" className={`chip-btn${selectedSample === sample.id && rawText === SAMPLE_DRAFTS[sample.id].body ? " is-selected" : ""}`} onClick={() => chooseSample(sample.id)}>{sample.label}</button>)}</div><label className="btn btn-outline btn-sm upload-label" htmlFor="draft-file">Unggah .docx / .pdf</label></div></div>

      <div className="manuscript-sheet"><div className="sheet-margin-rule" aria-hidden="true" /><div className="sheet-body">
        <div className="tab-list" role="tablist" aria-label="Sumber draf"><button type="button" role="tab" id="draft-tab-file" aria-controls="draft-panel-file" aria-selected={tab === "file"} onClick={() => setTab("file")} className="tab-button">Unggah File</button><button type="button" role="tab" id="draft-tab-text" aria-controls="draft-panel-text" aria-selected={tab === "text"} onClick={() => setTab("text")} className="tab-button">Tempel Teks</button></div>
        <input ref={inputRef} id="draft-file" name="draft_file" type="file" accept=".docx,.pdf,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" className="sr-only" onChange={(event) => acceptFile(event.target.files?.[0])} />
        <div id="draft-panel-file" role="tabpanel" aria-labelledby="draft-tab-file" hidden={tab !== "file"} className="tab-panel">{file ? <div className="file-summary"><div className="min-w-0"><p className="truncate text-sm font-semibold text-ink">{file.name}</p><p>{(file.size / 1024 / 1024).toFixed(2)} MB</p></div><button type="button" onClick={clearFile} className="btn btn-outline">Hapus file</button></div> : <label htmlFor="draft-file" role="button" tabIndex={0} aria-label="Pilih file draf DOCX atau PDF" onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); inputRef.current?.click(); } }} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); acceptFile(event.dataTransfer.files[0]); }} className="dropzone"><span className="dropzone-mark" aria-hidden="true">+</span><span className="dropzone-title">Tarik file ke sini atau pilih dari perangkat</span><span className="dropzone-note">.docx atau .pdf, maksimal 15 MB</span></label>}</div>
        <div id="draft-panel-text" role="tabpanel" aria-labelledby="draft-tab-text" hidden={tab !== "text"} className="tab-panel"><label htmlFor="raw-text" className="field-label">Teks draf</label><textarea id="raw-text" name="raw_text" value={rawText} onChange={(event) => { setSelectedSample("esai"); onRawTextChange(event.target.value); }} rows={12} maxLength={150000} spellCheck className="manuscript-textarea draft-textarea" placeholder="Tulis atau tempelkan draf naskah Anda di sini..." aria-describedby="text-count" aria-invalid={rawText.length > 0 && !textResult.valid} /><div id="text-count" className="text-count"><span>{countWords(rawText)} kata</span><span>{rawText.length.toLocaleString("id-ID")} / 150.000 karakter</span></div></div>
      </div></div>
      {error && <p className="inline-error" role="alert">{error}</p>}
    </div>
  );
}
