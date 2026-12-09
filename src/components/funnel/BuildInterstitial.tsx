"use client";

import { useEffect, useState } from "react";
import { useBrandChrome } from "@/components/BrandChromeProvider";

const STAGES = ["Assembling agreement", "Attaching schedules", "Sealing the packet", "Opening signing session"];
const SLOW_AFTER_S = 90;

/** Ghost-mode brand mark and live stage readout while a step is being built server-side. */
export function BuildInterstitial(props: { contact: string }): JSX.Element {
  const brand = useBrandChrome();
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, []);
  const stage = STAGES[Math.floor(elapsed / 4) % STAGES.length];

  return (
    <div role="status" aria-live="polite" className="flex min-h-[70vh] flex-col items-center justify-center gap-8 p-6 text-center">
      <img src={brand.topMark} alt="" aria-hidden className="h-16 w-auto animate-ghost-flash" />
      <div className="h-px w-48 overflow-hidden bg-bone/10">
        <div className="h-full w-1/3 animate-ghost-sweep bg-accent-gold" />
      </div>
      <p className="text-xs uppercase tracking-institutional text-bone/70">{stage}…</p>
      <p className="text-xs text-bone/40">
        {elapsed < SLOW_AFTER_S
          ? `Building your signing session · ${elapsed}s. This page updates on its own.`
          : `This is taking longer than usual · ${elapsed}s. Keep this page open, or write to ${props.contact}.`}
      </p>
    </div>
  );
}
