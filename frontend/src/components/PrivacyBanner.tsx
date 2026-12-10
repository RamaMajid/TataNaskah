"use client";

import { useEffect, useState } from "react";

interface PrivacyBannerProps {
  expiresAt: string | null;
  deleting: boolean;
  onDelete: () => void;
}

function remaining(expiresAt: string | null): string {
  if (!expiresAt) return "15:00";
  const seconds = Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000));
  return `${Math.floor(seconds / 60).toString().padStart(2, "0")}:${(seconds % 60).toString().padStart(2, "0")}`;
}

export function PrivacyBanner({ expiresAt, deleting, onDelete }: PrivacyBannerProps) {
  const [countdown, setCountdown] = useState(() => remaining(expiresAt));
  useEffect(() => {
    setCountdown(remaining(expiresAt));
    const timer = window.setInterval(() => setCountdown(remaining(expiresAt)), 1000);
    return () => window.clearInterval(timer);
  }, [expiresAt]);

  return (
    <aside className="flex flex-wrap items-center justify-between gap-3 border border-[#bfdbfe] bg-primary-soft p-4" aria-label="Privasi sesi">
      <p className="text-sm leading-6 text-secondary">File diproses sementara dan otomatis dihapus dalam <strong className="font-mono text-ink">{countdown}</strong>.</p>
      <button type="button" onClick={onDelete} disabled={deleting} className="min-h-11 border border-primary bg-surface px-4 text-sm font-semibold text-primary hover:bg-white disabled:opacity-60">{deleting ? "Menghapus..." : "Hapus Sesi Sekarang"}</button>
    </aside>
  );
}
