"use client";

import Link from "next/link";
import { BuildInterstitial } from "@/components/funnel/BuildInterstitial";
import { useDeal } from "@/components/funnel/useDeal";

const SIGN_STAGES = ["Preparing packet", "Read and sign", "Executed"] as const;

/** Assembled packet contents and the LibreSign signer, embedded. */
export function LegalPacket(props: { dealId: string }): JSX.Element {
  const { deal, error } = useDeal(props.dealId);
  if (error) return <p className="text-sm text-bone/70">This agreement link is not valid ({error}).</p>;
  if (!deal) return <p className="text-xs uppercase tracking-institutional text-bone/50">Loading agreement…</p>;
  const signed = !["plan_configured", "schedules_assembled"].includes(deal.state);
  const documents = ["Order Form", "Master Services Agreement v2.6", ...deal.schedules.map((s) => s.title)];
  const stage = signed ? 2 : deal.signUrl ? 1 : 0;

  return (
    <div className="grid gap-px bg-bone/20 xl:grid-cols-[260px_1fr]">
      <aside className="bg-obsidian p-6">
        <h2 className="text-xs font-medium uppercase tracking-institutional text-bone/60">Agreement packet</h2>
        <p className="mt-3 text-sm text-bone">{deal.company} — {deal.planName}</p>
        <p className="mt-2 text-xs text-bone/60">
          {documents.length} documents in one packet. One signature covers all of them.
        </p>
        <ol className="mt-6 space-y-3 text-sm text-bone/80">
          {documents.map((title, i) => (
            <li key={title} className="flex gap-3">
              <span className="w-6 shrink-0 text-xs text-bone/40">{String(i + 1).padStart(2, "0")}</span>
              {title}
            </li>
          ))}
        </ol>
        <ol aria-label="Signing progress" className="mt-8 space-y-2 border-t border-bone/20 pt-6">
          {SIGN_STAGES.map((label, i) => (
            <li
              key={label}
              aria-current={i === stage ? "step" : undefined}
              className={`text-xs uppercase tracking-institutional ${i === stage ? "text-accent-gold" : i < stage ? "text-bone/70" : "text-bone/30"}`}
            >
              {i < stage ? "✓ " : `${i + 1} `}
              {label}
            </li>
          ))}
        </ol>
        <p className="mt-6 text-xs text-bone/50">Fees: Pricing Schedule Version 2026.2.</p>
        {deal.error ? <p className="mt-4 text-xs text-bone/60">Status: {deal.error}</p> : null}
      </aside>
      <section className="min-h-[70vh] bg-obsidian">
        {signed ? (
          <div className="p-6">
            <h2 className="text-xl font-medium uppercase tracking-institutional">Agreement executed</h2>
            <Link href={`/checkout/${deal.dealId}`} className="mt-6 inline-block border border-accent-gold px-6 py-3 text-xs uppercase tracking-institutional hover:bg-accent-gold hover:text-obsidian">
              Continue to payment
            </Link>
          </div>
        ) : deal.signUrl ? (
          <iframe title="Sign agreement" src={deal.signUrl} className="h-[80vh] w-full border-0 bg-bone" />
        ) : (
          <BuildInterstitial contact="sales@exfct.com" />
        )}
      </section>
    </div>
  );
}
