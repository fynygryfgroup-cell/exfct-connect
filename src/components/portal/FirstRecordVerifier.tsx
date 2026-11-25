"use client";

import { useEffect, useState } from "react";

type Result = { sealed: boolean; record: Record<string, unknown> | null } | { error: string };

/** Polls the tenant's latest record until the first one is sealed. The key stays in memory only. */
export function FirstRecordVerifier(props: { intervalMs?: number }): JSX.Element {
  const [key, setKey] = useState("");
  const [armed, setArmed] = useState(false);
  const [result, setResult] = useState<Result | null>(null);

  useEffect(() => {
    if (!armed || !key) return;
    let stop = false;
    const poll = async () => {
      const res = await fetch("/api/portal/first-record", { headers: { "x-tenant-key": key }, cache: "no-store" });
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
  }, [armed, key, props.intervalMs]);

  const sealed = result && "sealed" in result && result.sealed;
  return (
    <section className="border border-bone/20 p-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-medium uppercase tracking-institutional text-bone/60">First record</h2>
        <span className={`h-3 w-3 ${sealed ? "bg-accent-gold" : "bg-bone/20"}`} aria-hidden />
      </div>
      {sealed ? (
        <p className="mt-4 text-sm text-bone">
          SEALED.{" "}
          <span className="text-bone/60">{String((result as { record: Record<string, unknown> | null }).record?.id ?? "")}</span>
        </p>
      ) : (
        <form
          className="mt-4 flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            setArmed(true);
          }}
        >
          <label className="text-xs uppercase tracking-institutional text-bone/50" htmlFor="tenant-key">
            Tenant API key (not stored)
          </label>
          <input
            id="tenant-key"
            type="password"
            autoComplete="off"
            value={key}
            onChange={(e) => {
              setKey(e.target.value);
              setArmed(false);
            }}
            className="border border-bone/30 bg-transparent px-3 py-2 text-sm text-bone outline-none focus:border-bone"
          />
          <button type="submit" disabled={!key} className="self-start border border-bone/30 px-4 py-2 text-xs uppercase tracking-institutional hover:border-bone disabled:opacity-40">
            {armed ? "Watching…" : "Verify"}
          </button>
          {result && "error" in result ? <p className="text-xs text-bone/60">{result.error}</p> : null}
          {armed && result && "sealed" in result && !result.sealed ? (
            <p className="text-xs text-bone/60">No record yet. Send one request through your tenant.</p>
          ) : null}
        </form>
      )}
    </section>
  );
}
