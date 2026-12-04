"use client";

import { useEffect, useState } from "react";
import { dollars, enterpriseOrderForm, isoDay, type Cadence } from "@/lib/registry-enterprise";

type Terms = {
  msa: { text: string; sha256: string; version: string };
  plans: { code: string; name: string; amountCents: number; currency: string; interval: string; cadences?: { code: Cadence; amountCents: number; label: string }[] }[];
};

const field = "w-full border border-white/30 bg-transparent px-3 py-2 text-sm text-white outline-none focus:border-white";

/** One step: plan, signer, the MSA (and Order Form for Enterprise), one checkbox, AGREE AND PAY or AGREE AND REQUEST INVOICE. */
export default function RegistryCheckout(): JSX.Element {
  const [terms, setTerms] = useState<Terms | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ company: "", signerName: "", signerTitle: "", email: "", accept: false });
  const [code, setCode] = useState("business");
  const [cadence, setCadence] = useState<Cadence>("annual");

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("plan") === "enterprise") setCode("enterprise");
  }, []);

  useEffect(() => {
    fetch("/api/registry/terms")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("unavailable"))))
      .then((t) => setTerms(t as Terms))
      .catch(() => setError("Checkout is unavailable right now. Please try again shortly."));
  }, []);

  const plan = terms?.plans.find((p) => p.code === code) ?? terms?.plans[0];
  const enterprise = plan?.code === "enterprise";
  const ready = Boolean(terms && plan && form.company && form.signerName && form.signerTitle && form.email && form.accept);

  async function submit(): Promise<void> {
    if (!terms || !plan) return;
    setBusy(true);
    setError("");
    const res = await fetch("/api/registry/order", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...form, plan: plan.code, cadence: enterprise ? cadence : undefined, msaSha256: terms.msa.sha256 }),
    });
    const body = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
    if (body.url) {
      window.location.href = body.url;
      return;
    }
    setBusy(false);
    setError(
      body.error === "corporate_email_required"
        ? "Use your work email address."
        : body.error === "msa_changed_reload"
          ? "The agreement was updated. Reload the page to review the current version."
          : "Something went wrong. Please check the form and try again.",
    );
  }

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm({ ...form, [k]: k === "accept" ? e.target.checked : e.target.value });

  return (
    <main className="mx-auto max-w-[900px] px-6 py-16 text-white" style={{ fontFamily: "Montserrat, sans-serif" }}>
      <p className="text-center text-xs tracking-[0.3em] text-white/60">REGULATION REGISTRY</p>
      <h1 className="mt-3 text-center text-3xl tracking-wide">CHECKOUT</h1>
      {terms && (
        <div className="mt-10 flex justify-center gap-3">
          {terms.plans.map((p) => (
            <button key={p.code} type="button" onClick={() => { setCode(p.code); setForm({ ...form, accept: false }); }} className={`border px-6 py-2 text-xs tracking-[0.2em] ${p.code === plan?.code ? "border-white bg-white text-black" : "border-white/30"}`}>
              {p.name}
            </button>
          ))}
        </div>
      )}
      {plan && !enterprise && (
        <section className="mt-6 border border-white/30 p-6 text-center">
          <p className="text-sm tracking-[0.2em]">{plan.name}</p>
          <p className="mt-2 text-4xl">
            ${(plan.amountCents / 100).toLocaleString("en-US")}
            <span className="text-base text-white/60"> / {plan.interval}</span>
          </p>
          <p className="mt-2 text-xs text-white/60">Billed by FYNYGRYF GROUP LLC as billing agent for CIVITAS GROUP LLC. Taxes may apply.</p>
        </section>
      )}
      {plan && enterprise && (
        <section className="mt-6 border border-white/30 p-6 text-center">
          <p className="text-sm tracking-[0.2em]">{plan.name} — 12-MONTH TERM</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {plan.cadences?.map((c) => (
              <label key={c.code} className={`cursor-pointer border p-4 ${cadence === c.code ? "border-white" : "border-white/30"}`}>
                <input type="radio" name="cadence" className="sr-only" checked={cadence === c.code} onChange={() => { setCadence(c.code); setForm({ ...form, accept: false }); }} />
                <span className="block text-xs tracking-[0.2em]">{c.label.toUpperCase()}</span>
                <span className="mt-1 block text-3xl">{dollars(c.amountCents)}</span>
                <span className="block text-xs text-white/60">{c.code === "annual" ? "one ACH or bank-transfer invoice for the year" : "a month by card, for 12 months"}</span>
              </label>
            ))}
          </div>
          <p className="mt-4 text-xs text-white/60">
            {cadence === "annual"
              ? "Paid by ACH debit or bank transfer on an invoice from FYNYGRYF GROUP LLC as billing agent for CIVITAS GROUP LLC, due in 30 days. Your key opens once the invoice is paid."
              : "Charged by card each month through Stripe by FYNYGRYF GROUP LLC as billing agent for CIVITAS GROUP LLC. Your key is shown once the first payment clears. Taxes may apply."}
          </p>
          <p className="mt-2 text-xs text-white/60">
            Need more volume or custom terms? <a className="underline" href="https://regulation-registry.com/request-access/">Request a custom contract</a>.
          </p>
        </section>
      )}
      <section className="mt-8 grid gap-4 sm:grid-cols-2">
        <label className="text-xs tracking-[0.2em]">COMPANY<input className={field} value={form.company} onChange={set("company")} autoComplete="organization" /></label>
        <label className="text-xs tracking-[0.2em]">WORK EMAIL<input className={field} type="email" value={form.email} onChange={set("email")} autoComplete="email" /></label>
        <label className="text-xs tracking-[0.2em]">FULL NAME<input className={field} value={form.signerName} onChange={set("signerName")} autoComplete="name" /></label>
        <label className="text-xs tracking-[0.2em]">TITLE<input className={field} value={form.signerTitle} onChange={set("signerTitle")} autoComplete="organization-title" /></label>
      </section>
      {terms && (
        <section className="mt-8">
          <p className="text-xs tracking-[0.2em]">MASTER SERVICES AGREEMENT — VERSION {terms.msa.version}</p>
          <pre className="mt-2 h-72 overflow-y-auto whitespace-pre-wrap border border-white/30 p-4 text-xs leading-relaxed text-white/80" style={{ fontFamily: "Montserrat, sans-serif" }}>
            {terms.msa.text}
          </pre>
          <p className="mt-1 break-all text-[10px] text-white/50">sha256 {terms.msa.sha256}</p>
          {enterprise && (
            <>
              <p className="mt-6 text-xs tracking-[0.2em]">ORDER FORM</p>
              <pre className="mt-2 whitespace-pre-wrap border border-white/30 p-4 text-xs leading-relaxed text-white/80" style={{ fontFamily: "Montserrat, sans-serif" }}>
                {enterpriseOrderForm({ company: form.company || "[your company]", cadence, termStart: isoDay() })}
              </pre>
            </>
          )}
          <label className="mt-4 flex items-start gap-3 text-sm">
            <input type="checkbox" className="mt-1" checked={form.accept} onChange={set("accept")} />
            <span>
              I agree to the Regulation Registry Master Services Agreement{enterprise ? " and the Order Form above" : ""} and sign {enterprise ? "them" : "it"} electronically on behalf of my company. I am authorized to bind it.
            </span>
          </label>
        </section>
      )}
      {error && <p className="mt-6 text-center text-sm text-red-300">{error}</p>}
      <div className="mt-8 text-center">
        <button type="button" disabled={!ready || busy} onClick={submit} className="border border-white px-8 py-3 text-sm tracking-[0.2em] disabled:opacity-40">
          {busy ? (enterprise && cadence === "annual" ? "SENDING INVOICE…" : "OPENING PAYMENT…") : enterprise && cadence === "annual" ? "AGREE AND REQUEST INVOICE" : "AGREE AND PAY"}
        </button>
      </div>
    </main>
  );
}
