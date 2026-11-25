"use client";

import { useCallback, useEffect, useState } from "react";

/** The four Schedule E (Output and Export) report types. */
export const SCHEDULE_E_REPORTS = [
  { id: "record-ledger", title: "Record ledger", fit: "Every sealed record in the period." },
  { id: "clearance-decisions", title: "Clearance decisions", fit: "Allow / alert / redact / hold / block outcomes." },
  { id: "chain-of-custody", title: "Chain of custody", fit: "Custody attestation for the period's records." },
  { id: "full-export", title: "Full export", fit: "Portable archive of the engagement's records." },
] as const;

export type ScheduleEReportId = (typeof SCHEDULE_E_REPORTS)[number]["id"];

type ClientExport = {
  id: string;
  reportType: string;
  periodFrom: string;
  periodTo: string;
  status: "READY" | "FAILED";
  error: string | null;
  sha256: string | null;
  recordCount: number | null;
  truncated: boolean;
  createdAt: string;
};

const CAN_EXPORT = ["OWNER", "DECISION_MAKER", "ADMIN"];

/** Requests Schedule E exports and lists delivered ones; each download is hash-checked server-side. */
export function ScheduleEReportBuilder(): JSX.Element {
  const [report, setReport] = useState<ScheduleEReportId>("record-ledger");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [list, setList] = useState<{ role: string; exports: ClientExport[] } | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/portal/exports", { cache: "no-store" });
    const body = (await res.json().catch(() => ({}))) as { role?: string; exports?: ClientExport[]; error?: string };
    setList({ role: body.role ?? "VIEWER", exports: body.exports ?? [] });
    if (body.error) setMessage(body.error);
  }, []);
  useEffect(() => void load(), [load]);

  const canExport = list ? CAN_EXPORT.includes(list.role) : false;

  return (
    <form
      className="border border-bone/20 p-6"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setMessage(null);
        const res = await fetch("/api/portal/exports", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ type: report, from, to }),
        });
        const body = (await res.json().catch(() => ({ error: "bad_response" }))) as { ok?: boolean; error?: string; recordCount?: number };
        setMessage(body.ok ? `EXPORT READY — ${body.recordCount ?? 0} records.` : `EXPORT FAILED — ${body.error ?? res.status}`);
        setBusy(false);
        await load();
      }}
    >
      <h2 className="text-xs font-medium uppercase tracking-institutional text-bone/60">Schedule E report</h2>
      <div className="mt-4 grid gap-px bg-bone/20 md:grid-cols-4">
        {SCHEDULE_E_REPORTS.map((r) => (
          <button
            key={r.id}
            type="button"
            onClick={() => setReport(r.id)}
            className={`bg-obsidian p-4 text-left ${report === r.id ? "outline outline-2 outline-accent-gold" : ""}`}
          >
            <span className="block text-xs font-medium uppercase tracking-institutional text-bone">{r.title}</span>
            <span className="mt-2 block text-xs text-bone/60">{r.fit}</span>
          </button>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-4">
        {[
          ["From", from, setFrom],
          ["To", to, setTo],
        ].map(([label, value, set]) => (
          <label key={label as string} className="flex flex-col text-xs uppercase tracking-institutional text-bone/50">
            {label as string}
            <input
              type="date"
              required
              value={value as string}
              onChange={(e) => (set as (v: string) => void)(e.target.value)}
              className="mt-1 border border-bone/30 bg-transparent px-3 py-2 text-sm text-bone"
            />
          </label>
        ))}
      </div>
      <button
        type="submit"
        disabled={busy || !canExport}
        className="mt-6 border border-bone/30 px-4 py-2 text-xs uppercase tracking-institutional hover:border-bone disabled:opacity-40"
      >
        {busy ? "Generating…" : "Generate report"}
      </button>
      {list && !canExport ? <p className="mt-3 text-xs text-bone/60">Only an owner, decision maker or admin can generate exports.</p> : null}
      {message ? <p className="mt-3 text-xs text-bone/60">{message}</p> : null}
      <h3 className="mt-8 text-xs font-medium uppercase tracking-institutional text-bone/60">Delivered exports</h3>
      {list && list.exports.length === 0 ? <p className="mt-3 text-sm text-bone/70">No exports yet.</p> : null}
      <ul className="mt-3 divide-y divide-bone/10">
        {(list?.exports ?? []).map((x) => (
          <li key={x.id} className="flex flex-wrap items-center justify-between gap-4 py-3">
            <div>
              <p className="text-sm text-bone">
                {SCHEDULE_E_REPORTS.find((r) => r.id === x.reportType)?.title ?? x.reportType} — {x.periodFrom} → {x.periodTo}
                {x.status === "READY" ? `, ${x.recordCount ?? 0} records${x.truncated ? " (truncated)" : ""}` : ""}
              </p>
              <p className="mt-1 break-all text-[10px] uppercase tracking-institutional text-bone/50">
                {x.status === "READY" ? `SHA-256 ${x.sha256}` : `FAILED — ${x.error}`}
              </p>
            </div>
            {x.status === "READY" ? (
              <a href={`/api/portal/exports?id=${encodeURIComponent(x.id)}`} className="border border-bone/30 px-3 py-1 text-[10px] uppercase tracking-institutional hover:border-bone">
                Download
              </a>
            ) : null}
          </li>
        ))}
      </ul>
    </form>
  );
}
