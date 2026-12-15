"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { EmbeddedPayment } from "@/components/funnel/EmbeddedPayment";
import { useDeal } from "@/components/funnel/useDeal";

type PaySession = { publishableKey?: string; clientSecret?: string; url?: string; amountDue?: number; error?: string };

/** Errors that clear by themselves once Stripe has created and finalized the first invoice. */
const PENDING = new Set(["invoice_not_ready", "no_invoice", "no_payment_intent"]);

const usd = (cents: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);

/** Stripe card/ACH checkout when configured; otherwise wire/ACH invoice instructions. */
export function CheckoutPanel(props: { dealId: string }): JSX.Element {
  const router = useRouter();
  const { deal, error } = useDeal(props.dealId);
  const [busy, setBusy] = useState(false);
  const [session, setSession] = useState<PaySession | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const payable = deal?.state === "libresign_executed" && deal.stripe && !deal.paymentCaptured;

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("redirect_status") === "succeeded") setSubmitted(true);
  }, []);

  useEffect(() => {
    if (!payable || session) return;
    void fetch("/api/stripe/checkout", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ dealId: props.dealId }),
    })
      .then((res) => res.json().catch(() => ({ error: "checkout_failed" })) as Promise<PaySession>)
      .then((body: PaySession) => setSession(body));
  }, [payable, session, props.dealId]);

  useEffect(() => {
    if (session?.error === "already_paid") setSubmitted(true);
    if (!session?.error || !PENDING.has(session.error)) return;
    const retry = setTimeout(() => setSession(null), 4000);
    return () => clearTimeout(retry);
  }, [session]);

  if (error) return <p className="text-sm text-bone/70">This checkout link is not valid ({error}).</p>;
  if (!deal) return <p className="text-xs uppercase tracking-institutional text-bone/50">Loading…</p>;

  if (deal.state === "plan_configured") {
    return <p className="text-sm text-bone/70">Review and sign the agreement first: <a className="underline" href={`/legal/${deal.dealId}`}>go to MSA</a>.</p>;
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

  /** Fallback when the embedded form isn't configured: the Stripe-hosted invoice page. */
  function openHosted() {
    if (!session?.url) return;
    setBusy(true);
    window.location.href = session.url;
  }

  return (
    <div className="grid gap-px bg-bone/20 md:grid-cols-2">
      <section className="bg-obsidian p-6">
        <h2 className="text-xs font-medium uppercase tracking-institutional text-bone/60">First invoice</h2>
        <p className="mt-3 text-2xl font-medium text-bone">{usd(session?.amountDue ?? deal.amountCents)}</p>
        <p className="mt-2 text-sm text-bone/70">{deal.planName} — per Pricing Schedule Version 2026.2</p>
        {session?.amountDue !== undefined && session.amountDue !== deal.amountCents ? (
          <p className="mt-2 text-xs text-bone/60">Plan price {usd(deal.amountCents)}; discounts and add-ons applied.</p>
        ) : null}
        {deal.error ? <p className="mt-4 text-xs text-bone/60">Status: {deal.error}</p> : null}
        <button type="button" onClick={() => router.back()} className="mt-6 border border-bone/30 px-6 py-3 text-xs uppercase tracking-institutional text-bone/70 hover:bg-bone/10">
          BACK
        </button>
      </section>
      <section className="bg-obsidian p-6">
        {deal.stripe ? (
          <>
            <h2 className="text-xs font-medium uppercase tracking-institutional text-bone/60">Pay by card or ACH</h2>
            {submitted ? (
              <p role="status" className="mt-6 text-sm text-bone/70">Payment submitted. Confirming with Stripe… this page moves on to ACCESS by itself.</p>
            ) : session?.clientSecret && session.publishableKey ? (
              <div className="mt-6">
                <EmbeddedPayment dealId={deal.dealId} publishableKey={session.publishableKey} clientSecret={session.clientSecret} onPaid={() => setSubmitted(true)} />
              </div>
            ) : session?.url ? (
              <button type="button" disabled={busy} onClick={openHosted} className="mt-6 border border-accent-gold px-6 py-3 text-xs uppercase tracking-institutional hover:bg-accent-gold hover:text-obsidian disabled:opacity-40">
                {busy ? "Opening Stripe…" : "Pay with Stripe"}
              </button>
            ) : session?.error && !PENDING.has(session.error) ? (
              <p role="status" className="mt-6 text-sm text-bone/70">
                The payment form is unavailable right now. Your invoice from CIVITAS GROUP LLC has been emailed and can be paid from there, or reload this page in a minute.
              </p>
            ) : (
              <p role="status" className="mt-6 text-sm text-bone/70">Preparing your invoice… the payment form appears here in a few seconds.</p>
            )}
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
