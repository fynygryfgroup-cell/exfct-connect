"use client";

import { useState } from "react";

/** The four Schedule E (Output and Export) report types. */
export const SCHEDULE_E_REPORTS = [
  { id: "record-ledger", title: "Record ledger", fit: "Every sealed record in the period, with hashes." },
  { id: "clearance-decisions", title: "Clearance decisions", fit: "Interceptor allow / flag / block outcomes." },
  { id: "chain-of-custody", title: "Chain of custody", fit: "Custody trail for selected records." },
  { id: "full-export", title: "Full export", fit: "Portable archive of the engagement's records." },
] as const;

export type ScheduleEReportId = (typeof SCHEDULE_E_REPORTS)[number]["id"];

/** Builds a report request; generation itself is governed by Schedule E and is not wired yet. */
export function ScheduleEReportBuilder(): JSX.Element {
  const [report, setReport] = useState<ScheduleEReportId>("record-ledger");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [requested, setRequested] = useState(false);

  return (
    <form
      className="border border-bone/20 p-6"
      onSubmit={(e) => {
        e.preventDefault();
        setRequested(true);
      }}
    >
      <h2 className="text-xs font-medium uppercase tracking-institutional text-bone/60">Schedule E report</h2>
      <div className="mt-4 grid gap-px bg-bone/20 md:grid-cols-4">
        {SCHEDULE_E_REPORTS.map((r) => (
          <button
            key={r.id}
            type="button"
            onClick={() => {
              setReport(r.id);
              setRequested(false);
            }}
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
      <button type="submit" className="mt-6 border border-bone/30 px-4 py-2 text-xs uppercase tracking-institutional hover:border-bone">
        Request report
      </button>
      {requested ? (
        <p className="mt-3 text-xs text-bone/60">
          REPORT GENERATION IS NOT YET AVAILABLE. Request recorded locally: {report}, {from} → {to}.
        </p>
      ) : null}
    </form>
  );
}
