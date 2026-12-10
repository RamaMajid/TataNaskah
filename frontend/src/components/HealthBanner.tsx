"use client";

import React, { useEffect, useState } from "react";

import { getHealth } from "@/lib/api-client";

type HealthState = "checking" | "ready" | "waking";

export function HealthBanner() {
  const [state, setState] = useState<HealthState>("checking");
  const [version, setVersion] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getHealth().then((health) => {
      if (!active) return;
      setVersion(health.version);
      setState("ready");
    }).catch(() => {
      if (active) setState("waking");
    });
    return () => { active = false; };
  }, []);

  if (state === "ready") return <p className="text-xs text-muted" role="status">Server siap{version ? `, versi ${version}` : ""}.</p>;
  return <div className="border border-[#e5c878] bg-[var(--status-warning-bg)] px-3 py-2 text-xs text-[var(--status-warning-text)]" role="status" aria-live="polite"><span className="font-semibold">{state === "checking" ? "Memeriksa server..." : "Menyiapkan server..."}</span>{state === "waking" && <span className="ml-1">Coba lagi sebentar.</span>}</div>;
}
