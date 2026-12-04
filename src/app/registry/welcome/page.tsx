"use client";

import { useEffect, useRef, useState } from "react";
import { dollars } from "@/lib/registry-enterprise";

const PORTAL = "https://portal.regulation-registry.com";

type Claim = { key?: string; keyId?: string; tier?: string; api?: string; error?: string; invoiceNumber?: string | null; amountCents?: number | null; dueDate?: string | null; email?: string | null; sent?: boolean };

/** Shows the key once, on the browser that signed; Enterprise waits here for its first invoice to be paid. */
export default function RegistryWelcome(): JSX.Element {
  const [claim, setClaim] = useState<Claim | null>(null);
  const tries = useRef(0);

  useEffect(() => {
    let stop = false;
    async function open(): Promise<void> {
      const order = new URLSearchParams(window.location.search).get("order") ?? "";
      const link = new URLSearchParams(window.location.hash.slice(1)).get("k") ?? "";
      const res = await fetch("/api/registry/claim", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ order, link }) });
      const body = (await res.json().catch(() => ({ error: "issue_failed_retry" }))) as Claim;
      if (stop) return;
      if (res.status === 202 && body.error !== "invoice_open" && tries.current++ < 20) {
        setTimeout(open, 3000);
        return;
      }
      setClaim(body);
    }
    void open();
    return () => {
      stop = true;
    };
  }, []);

  const curl = claim?.key ? `curl -H "Authorization: Bearer ${claim.key}" ${claim.api}/v1/jurisdictions` : "";
  return (
    <main className="mx-auto max-w-[900px] px-6 py-16 text-center text-white" style={{ fontFamily: "Montserrat, sans-serif" }}>
      <p className="text-xs tracking-[0.3em] text-white/60">REGULATION REGISTRY</p>
      <h1 className="mt-3 text-3xl tracking-wide">{claim?.key ? `YOUR ${(claim.tier ?? "").toUpperCase()} KEY` : claim?.error === "invoice_open" ? "INVOICE SENT" : "WELCOME"}</h1>
      {!claim && <p className="mt-8 text-sm text-white/70">Confirming your payment…</p>}
      {claim?.key && (
        <>
          <p className="mt-6 text-sm text-white/70">This key is shown once. Copy it now and store it in your secrets manager.</p>
          <pre className="mt-4 break-all border border-white/30 p-4 text-sm" style={{ fontFamily: "Montserrat, sans-serif" }}>{claim.key}</pre>
          <button type="button" className="mt-3 border border-white px-6 py-2 text-xs tracking-[0.2em]" onClick={() => navigator.clipboard.writeText(claim.key ?? "")}>COPY KEY</button>
          <pre className="mt-6 whitespace-pre-wrap break-all border border-white/30 p-4 text-left text-xs" style={{ fontFamily: "Montserrat, sans-serif" }}>{curl}</pre>
          <p className="mt-6 text-sm text-white/70">
            <a className="underline" href="https://regulation-registry.com/docs/">Read the docs</a>.
          </p>
          <Portal />
        </>
      )}
      {claim?.error === "invoice_open" && (
        <div className="mt-8 text-sm text-white/70">
          {claim.sent ? (
            <p>
              Invoice {claim.invoiceNumber} for {dollars(claim.amountCents ?? 0)} has been emailed to {claim.email}, due {claim.dueDate}. Pay it by ACH debit or bank transfer from the
              link in that email.
            </p>
          ) : (
            <p>Your agreement is signed. Your invoice is being prepared and will be emailed to {claim.email} shortly.</p>
          )}
          <p className="mt-4">Once the payment clears, we email {claim.email} a link to open your key from any browser. Reopening this page in this browser also works.</p>
          <Portal />
        </div>
      )}
      {claim?.error && claim.error !== "invoice_open" && (
        <p className="mt-8 text-sm text-white/70">
          {claim.error === "key_already_opened"
            ? "This key was already opened. If you lost it, write to support@regulation-registry.com and we will reissue it."
            : claim.error === "payment_pending"
              ? "Your payment is still confirming. Reload this page in a minute."
              : claim.error === "open_on_the_signing_browser"
                ? "Open this page in the browser you used at checkout, or write to support@regulation-registry.com."
                : "We could not issue the key just now. Reload this page to try again."}
        </p>
      )}
    </main>
  );
}

function Portal(): JSX.Element {
  return (
    <p className="mt-6 text-sm text-white/70">
      Your signed agreement, keys and usage are in the client portal at{" "}
      <a className="underline" href={PORTAL}>
        portal.regulation-registry.com
      </a>
      . Sign in with the email you signed with. First visit:{" "}
      <a className="underline" href={`${PORTAL}/account/signup`}>
        create your account
      </a>{" "}
      with that address.
    </p>
  );
}
