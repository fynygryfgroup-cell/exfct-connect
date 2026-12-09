"use client";

import { useState } from "react";
import { useDeal } from "@/components/funnel/useDeal";

const usd = (cents: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);

/** Stripe card/ACH checkout when configured; otherwise wire/ACH invoice instructions. */
export function CheckoutPanel(props: { dealId: string }): JSX.Element {
  const { deal, error } = useDeal(props.dealId);
  const [busy, setBusy] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  if (error) return <p className="text-sm text-bone/70">This checkout link is not valid ({error}).</p>;
  if (!deal) return <p className="text-xs uppercase tracking-institutional text-bone/50">Loading…</p>;

  if (deal.state === "plan_configured") {
    return <p className="text-sm text-bone/70">Review and sign the agreement first: <a className="underline" href={`/legal/${deal.dealId}`}>go to REVIEW</a>.</p>;
  }
  if (deal.state === "schedules_assembled") {
    return (
      <p role="status" className="text-sm text-bone/70">
        Confirming your signature… this page updates on its own. Not signed yet? <a className="underline" href={`/sign/${deal.dealId}`}>Go to SIGN</a>.
      </p>
    );
  }
  if (deal.paymentCaptured || ["payment_captured", "provisioning_pending", "provisioned"].includes(deal.state)) {
    return (
      <div className="border border-bone/20 p-6">
        <h2 className="text-xl font-medium uppercase tracking-institutional">Payment received</h2>
        <p className="mt-3 text-sm text-bone/70">
          {deal.state === "provisioned" ? "Your environment is provisioned. Your access link is on its way by email." : "Your environment is being provisioned."}
        </p>
        {deal.portalUrl ? (
          <>
            <p className="mt-6 text-sm text-bone/70">
              Your signed agreement, invoice and next steps are in your client portal. Create your login with the email you signed with.
            </p>
            <a href={deal.portalUrl} className="mt-4 inline-block border border-accent-gold px-6 py-3 text-xs uppercase tracking-institutional hover:bg-accent-gold hover:text-obsidian">
              Open your client portal
            </a>
          </>
        ) : null}
      </div>
    );
  }

  async function pay() {
    setBusy(true);
    setPayError(null);
    const res = await fetch("/api/stripe/checkout", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ dealId: props.dealId }),
    });
    const body = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
    if (body.url) window.location.href = body.url;
    else {
      setBusy(false);
      setPayError(body.error ?? "checkout_failed");
    }
  }

  return (
    <div className="grid gap-px bg-bone/20 md:grid-cols-2">
      <section className="bg-obsidian p-6">
        <h2 className="text-xs font-medium uppercase tracking-institutional text-bone/60">First invoice</h2>
        <p className="mt-3 text-2xl font-medium text-bone">{usd(deal.amountCents)}</p>
        <p className="mt-2 text-sm text-bone/70">{deal.planName} — per Pricing Schedule Version 2026.2</p>
        {deal.error ? <p className="mt-4 text-xs text-bone/60">Status: {deal.error}</p> : null}
      </section>
      <section className="bg-obsidian p-6">
        {deal.stripe ? (
          <>
            <h2 className="text-xs font-medium uppercase tracking-institutional text-bone/60">Pay by card or ACH</h2>
            <button type="button" disabled={busy} onClick={() => void pay()} className="mt-6 border border-accent-gold px-6 py-3 text-xs uppercase tracking-institutional hover:bg-accent-gold hover:text-obsidian disabled:opacity-40">
              {busy ? "Opening Stripe…" : "Pay with Stripe"}
            </button>
            {payError ? <p className="mt-3 text-xs text-bone/60">{payError}</p> : null}
            <p className="mt-6 text-xs text-bone/50">Or pay the emailed invoice by wire or ACH credit.</p>
          </>
        ) : (
          <>
            <h2 className="text-xs font-medium uppercase tracking-institutional text-bone/60">Invoice instructions</h2>
            <p className="mt-4 text-sm leading-relaxed text-bone/80">
              {deal.invoiced
                ? "Your invoice from CIVITAS GROUP LLC has been emailed. Pay by wire or ACH against the invoice; terms are Net 30."
                : "Your invoice from CIVITAS GROUP LLC is being prepared and will arrive by email. Payment is by wire or ACH against the invoice; terms are Net 30."}
            </p>
            <p className="mt-4 text-xs text-bone/50">Provisioning starts as soon as payment is received.</p>
          </>
        )}
      </section>
    </div>
  );
}
