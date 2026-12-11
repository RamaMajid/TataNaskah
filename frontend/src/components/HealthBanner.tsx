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

  if (state === "ready") return <p className="health-banner" role="status">Server siap{version ? `, versi ${version}` : ""}.</p>;
  return <div className="health-banner" role="status" aria-live="polite"><strong>{state === "checking" ? "Memeriksa server..." : "Menyiapkan server..."}</strong>{state === "waking" && <span> Coba lagi sebentar.</span>}</div>;
}
