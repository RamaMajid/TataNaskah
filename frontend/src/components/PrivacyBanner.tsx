"use client";

import React, { useEffect, useState } from "react";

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

  return <aside className="privacy-banner" aria-label="Privasi sesi"><p>File diproses sementara dan otomatis dihapus dalam <strong>{countdown}</strong>.</p><button type="button" onClick={onDelete} disabled={deleting} className="secondary-button">{deleting ? "Menghapus..." : "Hapus Sesi Sekarang"}</button></aside>;
}
