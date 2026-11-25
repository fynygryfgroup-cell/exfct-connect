"use client";

import { useEffect, useState } from "react";

type Result = { sealed: boolean; record: { recordId: string; sealedAt: string } | null } | { error: string };

/** Polls the tenant's latest record until the first one is sealed. */
export function FirstRecordVerifier(props: { intervalMs?: number }): JSX.Element {
  const [result, setResult] = useState<Result | null>(null);

  useEffect(() => {
    let stop = false;
    const poll = async () => {
      const res = await fetch("/api/portal/first-record", { cache: "no-store" });
      const body = (await res.json().catch(() => ({ error: "bad_response" }))) as Result;
      if (stop) return;
      setResult(body);
      if ("sealed" in body && body.sealed) stop = true;
    };
    void poll();
    const t = setInterval(() => !stop && void poll(), props.intervalMs ?? 10000);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [props.intervalMs]);

  const sealed = result && "sealed" in result && result.sealed ? result.record : null;
  return (
    <section className="border border-bone/20 p-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-medium uppercase tracking-institutional text-bone/60">First record</h2>
        <span className={`h-3 w-3 ${sealed ? "bg-accent-gold" : "bg-bone/20"}`} aria-hidden />
      </div>
      {sealed ? (
        <p className="mt-4 text-sm text-bone">
          SEALED. <span className="text-bone/60">{sealed.recordId} — {sealed.sealedAt.slice(0, 19).replace("T", " ")} UTC</span>
        </p>
      ) : result && "error" in result ? (
        <p className="mt-4 text-xs text-bone/60">{result.error}</p>
      ) : (
        <p className="mt-4 text-xs text-bone/60">{result ? "No record yet. Send one request through your tenant." : "Checking…"}</p>
      )}
    </section>
  );
}
