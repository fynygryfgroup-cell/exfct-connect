"use client";

import { useEffect, useState } from "react";
import { useDeal } from "@/components/funnel/useDeal";

function Status({ dealId }: { dealId: string }): JSX.Element {
  const { deal, error } = useDeal(dealId, 6000);
  if (error) return <p className="mt-6 text-sm text-bone/80">We could not load your order. Your access link is still emailed once provisioning finishes.</p>;
  if (!deal) return <p className="mt-6 text-sm text-bone/60">Loading your order…</p>;
  const done = deal.state === "provisioned";
  return (
    <>
      <p className="mt-6 text-sm leading-relaxed text-bone/80">
        {done
          ? "Your Builder tenant is ready. We emailed a one-time link that shows your Clearance key."
          : deal.paymentCaptured
            ? "Payment received. Your tenant is being set up; this page updates on its own."
            : "Waiting for Stripe to confirm the payment. This page updates on its own."}
      </p>
      {deal.portalUrl ? (
        <a href={deal.portalUrl} className="mt-6 inline-block border border-bone/30 px-6 py-3 text-xs uppercase tracking-institutional hover:border-bone">
          Open your client portal
        </a>
      ) : null}
    </>
  );
}

export default function BuilderWelcomePage(): JSX.Element {
  const [dealId, setDealId] = useState("");
  useEffect(() => setDealId(new URLSearchParams(window.location.search).get("deal") ?? ""), []);
  return (
    <main className="flex min-h-[70vh] w-full items-center justify-center bg-obsidian px-6 py-16 text-bone">
      <div className="w-full max-w-2xl">
        <p className="text-xs uppercase tracking-institutional text-bone/50">EXFCT Connect</p>
        <h1 className="mt-3 text-3xl font-medium uppercase tracking-institutional">Welcome to Builder</h1>
        {/^[0-9a-f-]{36}$/.test(dealId) ? <Status dealId={dealId} /> : null}
      </div>
    </main>
  );
}
