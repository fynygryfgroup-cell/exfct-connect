"use client";

import { useEffect, useState } from "react";

type Agreement = { id: string; dealId: string; schedules: string[]; pricingScheduleVersion: string; sha256: string; executedAt: string; signerName: string };
type Engagement = { id: string; status: string; planCode: string; holdReason: string | null; holdSetBy: string | null };

/** Executed agreements (sealed in R2) and each engagement's litigation-hold switch. */
export function VaultList(props: { renderHold: (e: Engagement, role: string) => JSX.Element }): JSX.Element {
  const [agreements, setAgreements] = useState<Agreement[] | null>(null);
  const [engagements, setEngagements] = useState<{ role: string; list: Engagement[] } | null>(null);
  useEffect(() => {
    void fetch("/api/portal/executed-agreements", { cache: "no-store" })
      .then((r) => r.json() as Promise<{ agreements?: Agreement[] }>)
      .then((b) => setAgreements(b.agreements ?? []));
    void fetch("/api/portal/engagements", { cache: "no-store" })
      .then((r) => r.json() as Promise<{ role?: string; engagements?: Engagement[] }>)
      .then((b) => setEngagements({ role: b.role ?? "VIEWER", list: b.engagements ?? [] }));
  }, []);

  return (
    <div className="flex flex-col gap-6">
      <section className="border border-bone/20 p-6">
        <h2 className="text-xs font-medium uppercase tracking-institutional text-bone/60">Executed agreements</h2>
        {agreements && agreements.length === 0 ? <p className="mt-4 text-sm text-bone/70">No executed agreements yet.</p> : null}
        <ul className="mt-4 divide-y divide-bone/10">
          {(agreements ?? []).map((a) => (
            <li key={a.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
              <div>
                <p className="text-sm text-bone">
                  MSA v2.6 + {a.schedules.join(", ")} — signed by {a.signerName}, {a.executedAt.slice(0, 10)}
                </p>
                <p className="mt-1 break-all text-[10px] uppercase tracking-institutional text-bone/50">SHA-256 {a.sha256}</p>
              </div>
              <a href={`/api/portal/executed-agreements?id=${encodeURIComponent(a.id)}`} className="border border-bone/30 px-3 py-1 text-[10px] uppercase tracking-institutional hover:border-bone">
                Download
              </a>
            </li>
          ))}
        </ul>
      </section>
      {(engagements?.list ?? []).map((e) => (
        <div key={e.id}>{props.renderHold(e, engagements?.role ?? "VIEWER")}</div>
      ))}
    </div>
  );
}
