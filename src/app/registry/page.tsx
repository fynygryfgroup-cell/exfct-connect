"use client";

import { useEffect, useState } from "react";

type Terms = {
  msa: { text: string; sha256: string; version: string };
  plans: { code: string; name: string; amountCents: number; currency: string; interval: string }[];
};

const field = "w-full border border-white/30 bg-transparent px-3 py-2 text-sm text-white outline-none focus:border-white";

/** One step: plan, signer, the MSA, one checkbox, AGREE AND PAY. */
export default function RegistryCheckout(): JSX.Element {
  const [terms, setTerms] = useState<Terms | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ company: "", signerName: "", signerTitle: "", email: "", accept: false });

  useEffect(() => {
    fetch("/api/registry/terms")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("unavailable"))))
      .then((t) => setTerms(t as Terms))
      .catch(() => setError("Checkout is unavailable right now. Please try again shortly."));
  }, []);

  const plan = terms?.plans[0];
  const ready = Boolean(terms && plan && form.company && form.signerName && form.signerTitle && form.email && form.accept);

  async function submit(): Promise<void> {
    if (!terms || !plan) return;
    setBusy(true);
    setError("");
    const res = await fetch("/api/registry/order", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...form, plan: plan.code, msaSha256: terms.msa.sha256 }),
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
      {plan && (
        <section className="mt-10 border border-white/30 p-6 text-center">
          <p className="text-sm tracking-[0.2em]">{plan.name}</p>
          <p className="mt-2 text-4xl">
            ${(plan.amountCents / 100).toLocaleString("en-US")}
            <span className="text-base text-white/60"> / {plan.interval}</span>
          </p>
          <p className="mt-2 text-xs text-white/60">Billed by FYNYGRYF GROUP LLC as billing agent for CIVITAS GROUP LLC. Taxes may apply.</p>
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
          <label className="mt-4 flex items-start gap-3 text-sm">
            <input type="checkbox" className="mt-1" checked={form.accept} onChange={set("accept")} />
            <span>
              I agree to the Regulation Registry Master Services Agreement and sign it electronically on behalf of my company. I am authorized to bind it.
            </span>
          </label>
        </section>
      )}
      {error && <p className="mt-6 text-center text-sm text-red-300">{error}</p>}
      <div className="mt-8 text-center">
        <button type="button" disabled={!ready || busy} onClick={submit} className="border border-white px-8 py-3 text-sm tracking-[0.2em] disabled:opacity-40">
          {busy ? "OPENING PAYMENT…" : "AGREE AND PAY"}
        </button>
      </div>
    </main>
  );
}
