"use client";

import React, { useMemo, useState } from "react";

import type { DiffItem, JobDecisionAction, TypoCheckStatus } from "@/types/api";

interface DiffAuditPanelProps {
  diffItems: DiffItem[];
  formattingSummary: string[];
  typoCheck?: TypoCheckStatus | null;
  rejectedDiffIds?: string[];
  applyingDecisions?: boolean;
  activeDiffId?: string | null;
  onDecisionChange?: (diffId: string, decision: JobDecisionAction) => Promise<boolean> | void;
  onFocusDiff?: (diffId: string) => void;
}

type AuditTab = "typo" | "format";

export function DiffAuditPanel({
  diffItems,
  formattingSummary,
  typoCheck,
  rejectedDiffIds,
  applyingDecisions = false,
  activeDiffId = null,
  onDecisionChange,
  onFocusDiff,
}: DiffAuditPanelProps) {
  const [tab, setTab] = useState<AuditTab>(diffItems.length > 0 ? "typo" : "format");
  const [query, setQuery] = useState("");
  const [localDecisions, setLocalDecisions] = useState<Record<string, JobDecisionAction>>({});
  const rejectedSet = useMemo(() => new Set(rejectedDiffIds ?? []), [rejectedDiffIds]);

  const filtered = useMemo(
    () =>
      diffItems.filter((item) =>
        `${item.original} ${item.corrected} ${item.reason}`.toLocaleLowerCase().includes(query.toLocaleLowerCase()),
      ),
    [diffItems, query],
  );

  const decisionOf = (diffId: string): JobDecisionAction | undefined => {
    if (rejectedDiffIds !== undefined) {
      return rejectedSet.has(diffId) ? "rejected" : "accepted";
    }
    return localDecisions[diffId];
  };

  const handleDecision = (diffId: string, decision: JobDecisionAction) => {
    setLocalDecisions((current) => ({ ...current, [diffId]: decision }));
    if (onDecisionChange) void onDecisionChange(diffId, decision);
  };

  const rejectedCount = diffItems.filter((item) => decisionOf(item.diff_id) === "rejected").length;
  const acceptedCount = diffItems.length - rejectedCount;

  return (
    <section className="audit-card" aria-labelledby="audit-title">
      <div className="audit-heading">
        <div>
          <p className="section-kicker">Audit transparan</p>
          <h2 id="audit-title">Perubahan dokumen</h2>
        </div>
        {diffItems.length > 0 && (
          <p className="audit-summary" role="status">
            {applyingDecisions ? "Menyusun ulang dokumen..." : `${acceptedCount} diterapkan · ${rejectedCount} ditolak`}
          </p>
        )}
      </div>
      <div className="audit-tabs" role="tablist" aria-label="Jenis audit">
        <button
          type="button"
          role="tab"
          id="audit-tab-typo"
          aria-controls="audit-panel-typo"
          aria-selected={tab === "typo"}
          tabIndex={tab === "typo" ? 0 : -1}
          onClick={() => setTab("typo")}
          className="audit-tab"
        >
          Koreksi Typo ({diffItems.length})
        </button>
        <button
          type="button"
          role="tab"
          id="audit-tab-format"
          aria-controls="audit-panel-format"
          aria-selected={tab === "format"}
          tabIndex={tab === "format" ? 0 : -1}
          onClick={() => setTab("format")}
          className="audit-tab"
        >
          Perubahan Format
        </button>
      </div>
      <div id="audit-panel-typo" role="tabpanel" aria-labelledby="audit-tab-typo" hidden={tab !== "typo"} className="audit-panel">
        <label htmlFor="diff-search" className="sr-only">Cari perubahan</label>
        <input
          id="diff-search"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Cari perubahan..."
          className="diff-search"
        />
        {filtered.length === 0 ? (
          <p className="empty-copy">
            {diffItems.length > 0
              ? "Belum ada koreksi yang cocok."
              : typoCheck === "not_requested"
                ? "Pemeriksaan typo tidak dijalankan pada mode format saja."
                : typoCheck === "completed"
                  ? "Tidak ada typo terdeteksi. Teks penulis tetap utuh."
                  : "Pemeriksaan typo belum lengkap atau statusnya tidak tersedia."}
          </p>
        ) : (
          <div className="diff-list">
            {filtered.map((item) => {
              const decision = decisionOf(item.diff_id);
              const isRejected = decision === "rejected";
              const isFocused = activeDiffId === item.diff_id;
              return (
                <article
                  key={item.diff_id}
                  className={`diff-item${isFocused ? " is-focused" : ""}${isRejected ? " is-rejected" : ""}`}
                >
                  <div className="diff-meta">
                    <span className="diff-language">{item.language.toUpperCase()}</span>
                    <span>{item.block_id}</span>
                  </div>
                  <p className="diff-text original">{item.original}</p>
                  <p className="diff-text corrected">{item.corrected}</p>
                  <p className="diff-reason">{item.reason}</p>
                  <div className="diff-actions" aria-label={`Tindakan untuk ${item.diff_id}`}>
                    <button
                      type="button"
                      className="diff-action"
                      disabled={applyingDecisions}
                      aria-pressed={decision === "accepted"}
                      onClick={() => handleDecision(item.diff_id, "accepted")}
                    >
                      Terima
                    </button>
                    <button
                      type="button"
                      className="diff-action"
                      disabled={applyingDecisions}
                      aria-pressed={isRejected}
                      onClick={() => handleDecision(item.diff_id, "rejected")}
                    >
                      Tolak
                    </button>
                    {onFocusDiff && (
                      <button
                        type="button"
                        className="diff-action"
                        disabled={isRejected}
                        onClick={() => onFocusDiff(item.diff_id)}
                      >
                        Lihat di pratinjau
                      </button>
                    )}
                    {decision && (
                      <span className="diff-reason" role="status">
                        {isRejected ? "Perubahan ditolak." : "Perubahan diterima."}
                      </span>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
      <div id="audit-panel-format" role="tabpanel" aria-labelledby="audit-tab-format" hidden={tab !== "format"} className="audit-panel">
        {formattingSummary.length === 0 ? (
          <p className="empty-copy">Belum ada ringkasan format.</p>
        ) : (
          <ul className="format-list">
            {formattingSummary.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
