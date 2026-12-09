"use client";

import { useMemo, useState, type FormEvent } from "react";
import { loadStripe, type Appearance } from "@stripe/stripe-js";
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";

const BUTTON = "mt-6 border border-accent-gold px-6 py-3 text-xs uppercase tracking-institutional hover:bg-accent-gold hover:text-obsidian disabled:opacity-40";

/** The brand's CSS colour channels ("r g b") as rgb() for Stripe's appearance API. */
function brandColor(name: string, fallback: string): string {
  if (typeof window === "undefined") return fallback;
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v ? `rgb(${v.split(/\s+/).join(", ")})` : fallback;
}

/** Card / ACH debit for the deal's first invoice, paid on the PAY step itself. */
export function EmbeddedPayment(props: { dealId: string; publishableKey: string; clientSecret: string; onPaid: () => void }): JSX.Element {
  const stripePromise = useMemo(() => loadStripe(props.publishableKey), [props.publishableKey]);
  const appearance: Appearance = useMemo(
    () => ({
      theme: "night",
      variables: {
        fontFamily: "Montserrat, sans-serif",
        colorPrimary: brandColor("--brand-accent", "#c8a24a"),
        colorBackground: brandColor("--brand-ground", "#060606"),
        colorText: brandColor("--brand-text", "#f2efe8"),
        borderRadius: "0px",
      },
    }),
    [],
  );
  return (
    <Elements
      stripe={stripePromise}
      options={{
        clientSecret: props.clientSecret,
        appearance,
        fonts: [{ cssSrc: "https://fonts.googleapis.com/css2?family=Montserrat:wght@300;400;500&display=swap" }],
      }}
    >
      <PaymentForm dealId={props.dealId} onPaid={props.onPaid} />
    </Elements>
  );
}

function PaymentForm(props: { dealId: string; onPaid: () => void }): JSX.Element {
  const stripe = useStripe();
  const elements = useElements();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!stripe || !elements) return;
    setBusy(true);
    setMessage(null);
    // Bank redirects (and 3-D Secure fallbacks) come back to this same PAY page.
    const { error, paymentIntent } = await stripe.confirmPayment({
      elements,
      confirmParams: { return_url: `${window.location.origin}/checkout/${props.dealId}` },
      redirect: "if_required",
    });
    if (error) {
      setBusy(false);
      setMessage(error.message ?? "Payment failed. Check the details and try again.");
      return;
    }
    if (paymentIntent?.status === "processing") setMessage("Bank payment submitted. It can take a few business days to clear; this page will update when it does.");
    props.onPaid();
  }

  return (
    <form onSubmit={(e) => void submit(e)}>
      <PaymentElement options={{ layout: "tabs" }} />
      <button type="submit" disabled={!stripe || busy} className={BUTTON}>
        {busy ? "Processing…" : "Pay now"}
      </button>
      {message ? <p role="status" className="mt-3 text-xs text-bone/70">{message}</p> : null}
    </form>
  );
}
