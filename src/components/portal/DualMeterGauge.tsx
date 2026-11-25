"use client";

import { useEffect, useState } from "react";

type Meter = { code: string; name: string; units: number; included: number | null };

const MARKS = [0.8, 1.5];
const SCALE = 1.75;

/** Lago usage against included quantity, with the 80% and 150% lines marked. */
export function DualMeterGauge(): JSX.Element {
  const [meters, setMeters] = useState<Meter[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void fetch("/api/portal/meters", { cache: "no-store" })
      .then((r) => r.json() as Promise<{ meters?: Meter[]; error?: string }>)
      .then((b) => (b.meters ? setMeters(b.meters) : setError(b.error ?? "unavailable")))
      .catch(() => setError("unavailable"));
  }, []);

  if (error) return <p className="text-xs uppercase tracking-institutional text-bone/50">Meters unavailable — {error}</p>;
  if (!meters) return <p className="text-xs uppercase tracking-institutional text-bone/50">Loading meters…</p>;
  if (meters.length === 0) return <p className="text-xs uppercase tracking-institutional text-bone/50">No metered usage this period.</p>;

  return (
    <div className="grid gap-6 md:grid-cols-2">
      {meters.map((m) => {
        const ratio = m.included ? m.units / m.included : null;
        const fill = ratio === null ? 0 : Math.min(ratio / SCALE, 1);
        const over = ratio !== null && ratio >= 1.5 ? "bg-red-600" : ratio !== null && ratio >= 0.8 ? "bg-accent-gold" : "bg-bone";
        return (
          <section key={m.code} className="border border-bone/20 p-6">
            <h3 className="text-xs font-medium uppercase tracking-institutional text-bone/60">{m.name}</h3>
            <p className="mt-2 text-2xl font-medium text-bone">
              {m.units.toLocaleString()}
              <span className="text-sm text-bone/50"> / {m.included === null ? "—" : m.included.toLocaleString()}</span>
            </p>
            <div className="relative mt-4 h-3 w-full bg-bone/10" role="meter" aria-valuenow={m.units} aria-valuemin={0} aria-valuemax={m.included ?? undefined}>
              <div className={`h-full ${over}`} style={{ width: `${fill * 100}%` }} />
              {MARKS.map((mark) => (
                <span key={mark} className="absolute top-[-4px] h-5 w-px bg-bone/70" style={{ left: `${(mark / SCALE) * 100}%` }} title={`${mark * 100}%`} />
              ))}
            </div>
            <div className="relative mt-1 h-4 text-[10px] uppercase tracking-institutional text-bone/50">
              {MARKS.map((mark) => (
                <span key={mark} className="absolute -translate-x-1/2" style={{ left: `${(mark / SCALE) * 100}%` }}>
                  {mark * 100}%
                </span>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
