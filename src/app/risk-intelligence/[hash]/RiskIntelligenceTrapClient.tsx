"use client";

import { useEffect, useRef, useState } from "react";
import type { GapAnalysisPayload } from "@/lib/pro-crm-targets";

const serif = "'Times New Roman', Times, serif";
const mono = "'Courier New', Courier, monospace";

export function RiskIntelligenceTrapClient(props: {
  hash: string;
  initialStatus: string;
  gap: GapAnalysisPayload;
  expirationIso: string;
}): JSX.Element {
  const marked = useRef(false);
  const [status, setStatus] = useState(props.initialStatus);
  const [briefingBusy, setBriefingBusy] = useState(false);
  const [briefingDone, setBriefingDone] = useState(props.initialStatus === "BRIEFING_REQUESTED");

  useEffect(() => {
    if (marked.current) return;
    if (props.initialStatus !== "PROVISIONED") return;
    marked.current = true;
    void (async () => {
      try {
        const res = await fetch(`/api/pro-crm/sandboxes/${encodeURIComponent(props.hash)}`, { method: "PATCH" });
        if (!res.ok) return;
        const j = (await res.json()) as { status?: string };
        setStatus(typeof j.status === "string" ? j.status : "VIEWED");
      } catch {
        /* internal telemetry — silent failure keeps sterile surface */
      }
    })();
  }, [props.hash, props.initialStatus]);

  async function requestBriefing(): Promise<void> {
    if (briefingDone || briefingBusy || status !== "VIEWED") return;
    setBriefingBusy(true);
    try {
      const res = await fetch(`/api/pro-crm/sandboxes/${encodeURIComponent(props.hash)}/briefing`, {
        method: "POST",
      });
      if (res.ok) setBriefingDone(true);
    } finally {
      setBriefingBusy(false);
    }
  }

  const metrics = props.gap.metrics ? Object.entries(props.gap.metrics) : [];

  return (
    <article
      className="border border-neutral-400 bg-[#fcfcfc] px-8 py-12 shadow-[inset_0_1px_0_rgba(255,255,255,0.65)]"
      style={{ fontFamily: serif }}
    >
      <header className="border-b border-neutral-400 pb-8">
        <p className="text-[11px] uppercase tracking-[0.28em] text-neutral-600" style={{ fontFamily: mono }}>
          Civitas Group LLC · RTFCT Vanguard disposition (internal telemetry — no third-party analytics)
        </p>
        <h1 className="mt-6 text-2xl font-normal tracking-wide text-neutral-950 md:text-[1.65rem]">
          Evidentiary gap analysis
        </h1>
        <p className="mt-5 max-w-prose text-[15px] leading-relaxed text-neutral-800">
          The following materiel is furnished subject to institutional confidentiality obligations and automated sandbox
          disposition controls. Access constitutes acknowledgement that routing telemetry may be recorded exclusively on
          sovereign infrastructure for outbound readiness workflows.
        </p>
        <dl className="mt-8 grid gap-3 text-[13px] text-neutral-800" style={{ fontFamily: mono }}>
          <div className="flex flex-wrap gap-x-6 gap-y-1">
            <dt className="text-neutral-600">Disposition reference</dt>
            <dd>{props.hash.slice(0, 12)}…</dd>
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-1">
            <dt className="text-neutral-600">Sandbox validity through</dt>
            <dd>{props.expirationIso}</dd>
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-1">
            <dt className="text-neutral-600">Routing posture</dt>
            <dd>{briefingDone ? "BRIEFING_REQUESTED" : status}</dd>
          </div>
        </dl>
      </header>

      <section className="py-10">
        {props.initialStatus === "PROVISIONED" && status === "PROVISIONED" ? (
          <p className="mb-10 text-[13px] text-neutral-600" style={{ fontFamily: mono }}>
            Establishing evidentiary session ledger…
          </p>
        ) : null}

        {props.gap.executive_summary ? (
          <div className="mb-12">
            <h2 className="mb-4 text-[13px] uppercase tracking-[0.18em] text-neutral-700" style={{ fontFamily: mono }}>
              Executive précis
            </h2>
            <p className="max-w-prose whitespace-pre-wrap text-[15px] leading-[1.65] text-neutral-900">
              {props.gap.executive_summary}
            </p>
          </div>
        ) : null}

        {props.gap.findings && props.gap.findings.length > 0 ? (
          <div className="mb-12">
            <h2 className="mb-6 text-[13px] uppercase tracking-[0.18em] text-neutral-700" style={{ fontFamily: mono }}>
              Findings matrix
            </h2>
            <ol className="list-decimal space-y-5 pl-6 text-[15px] leading-relaxed text-neutral-900">
              {props.gap.findings.map((f, i) => (
                <li key={`${i}-${f.title ?? "finding"}`}>
                  <div style={{ fontFamily: mono }} className="text-[12px] uppercase tracking-[0.14em] text-neutral-600">
                    {(f.title ?? `Observation ${i + 1}`).trim()}
                    {f.severity ? ` · ${f.severity}` : ""}
                  </div>
                  {f.detail ? <p className="mt-2 max-w-prose">{f.detail}</p> : null}
                </li>
              ))}
            </ol>
          </div>
        ) : null}

        {metrics.length > 0 ? (
          <div className="mb-14">
            <h2 className="mb-4 text-[13px] uppercase tracking-[0.18em] text-neutral-700" style={{ fontFamily: mono }}>
              Quantitative indicators (aggregate)
            </h2>
            <table className="w-full border-collapse border border-neutral-400 text-[13px]" style={{ fontFamily: mono }}>
              <thead className="bg-neutral-100">
                <tr>
                  <th className="border border-neutral-400 px-3 py-2 text-left font-normal uppercase tracking-[0.12em]">
                    Indicator
                  </th>
                  <th className="border border-neutral-400 px-3 py-2 text-left font-normal uppercase tracking-[0.12em]">
                    Value
                  </th>
                </tr>
              </thead>
              <tbody>
                {metrics.map(([k, v]) => (
                  <tr key={k}>
                    <td className="border border-neutral-400 px-3 py-2 text-neutral-800">{k}</td>
                    <td className="border border-neutral-400 px-3 py-2 text-neutral-950">{String(v)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>

      <footer className="border-t border-neutral-400 pt-10">
        <button
          type="button"
          disabled={briefingBusy || briefingDone || status !== "VIEWED"}
          onClick={() => void requestBriefing()}
          className="w-full border border-neutral-950 bg-neutral-950 px-6 py-4 text-[13px] uppercase tracking-[0.22em] text-[#fcfcfc] disabled:cursor-not-allowed disabled:border-neutral-400 disabled:bg-neutral-400 disabled:text-neutral-700 md:inline-block md:w-auto md:min-w-[22rem]"
          style={{ fontFamily: mono }}
        >
          [ Request Architectural Briefing ]
        </button>
        {briefingDone ? (
          <p className="mt-6 text-[13px] text-neutral-700" style={{ fontFamily: mono }}>
            Routing acknowledgement queued — institutional counsel loop engaged through sovereign automation lanes.
          </p>
        ) : (
          <p className="mt-6 max-w-prose text-[12px] leading-relaxed text-neutral-600">
            This surface intentionally excludes conversational modalities and outbound remarketing scripts. Activation is
            ledger-bound only.
          </p>
        )}
      </footer>
    </article>
  );
}
