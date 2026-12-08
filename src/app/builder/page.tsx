"use client";

import { useState } from "react";
import { BUILDER } from "@/lib/builder";

const field = "w-full border border-bone/30 bg-transparent px-3 py-2 text-sm text-bone outline-none focus:border-bone";

const ERRORS: Record<string, string> = {
  corporate_email_required: "Use your work email. Your company domain becomes your organization in the client portal.",
  validation_failed: "Fill in every field and accept the agreement.",
  plan_not_billable: "Builder checkout is not open yet. Please try again shortly.",
  not_configured: "Checkout is unavailable right now. Please try again shortly.",
  portal_unavailable_retry: "Checkout could not start just now. Please try again in a minute.",
};

/** Builder self-serve: one form, one clickwrap, then Stripe Checkout. */
export default function BuilderPage(): JSX.Element {
  const [form, setForm] = useState({ company: "", signerName: "", signerTitle: "", email: "", interval: "monthly", accept: false });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  async function submit(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/builder/order", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(form) });
      const body = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (res.ok && body.url) window.location.href = body.url;
      else setError(ERRORS[body.error ?? ""] ?? "Something went wrong. Please try again.");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-[70vh] w-full items-center justify-center bg-obsidian px-6 py-16 text-bone">
      <div className="w-full max-w-2xl">
        <p className="text-xs uppercase tracking-institutional text-bone/50">EXFCT Connect</p>
        <h1 className="mt-3 text-3xl font-medium uppercase tracking-institutional">Builder</h1>
        <p className="mt-4 text-sm leading-relaxed text-bone/80">
          $299 a month or $2,990 a year, by card. Record logging with {BUILDER.retentionDays}-day rolling retention (no WORM lock),{" "}
          {BUILDER.maxAgents} active agents, {BUILDER.includedRequests.toLocaleString("en-US")} requests and{" "}
          {(BUILDER.includedTokens / 1_000_000).toLocaleString("en-US")}M tokens a month, and{" "}
          {BUILDER.includedRegistryChecks.toLocaleString("en-US")} US-Federal Regulation Registry checks a month. Documentation support.
        </p>
        <form onSubmit={submit} className="mt-8 space-y-5">
          <fieldset className="flex gap-6 text-sm text-bone/80">
            {(["monthly", "yearly"] as const).map((i) => (
              <label key={i} className="flex items-center gap-2">
                <input type="radio" name="interval" checked={form.interval === i} onChange={() => setForm({ ...form, interval: i })} />
                {i === "monthly" ? "Monthly — $299" : "Yearly — $2,990"}
              </label>
            ))}
          </fieldset>
          <label className="block text-xs uppercase tracking-institutional text-bone/60">
            Company legal name
            <input className={`${field} mt-2`} required value={form.company} onChange={set("company")} autoComplete="organization" />
          </label>
          <label className="block text-xs uppercase tracking-institutional text-bone/60">
            Your name
            <input className={`${field} mt-2`} required value={form.signerName} onChange={set("signerName")} autoComplete="name" />
          </label>
          <label className="block text-xs uppercase tracking-institutional text-bone/60">
            Title
            <input className={`${field} mt-2`} required value={form.signerTitle} onChange={set("signerTitle")} autoComplete="organization-title" />
          </label>
          <label className="block text-xs uppercase tracking-institutional text-bone/60">
            Work email
            <input type="email" className={`${field} mt-2`} required value={form.email} onChange={set("email")} autoComplete="email" />
          </label>
          <label className="flex items-start gap-3 text-sm text-bone/80">
            <input type="checkbox" className="mt-1" checked={form.accept} onChange={(e) => setForm({ ...form, accept: e.target.checked })} />
            <span>
              I am authorized to bind my company and I sign the Builder Order Form and the{" "}
              <a href="/legal/msa" className="underline" target="_blank" rel="noreferrer">Master Services Agreement</a> electronically.
            </span>
          </label>
          <button type="submit" disabled={busy || !form.accept} className="border border-bone/30 px-6 py-3 text-xs uppercase tracking-institutional hover:border-bone disabled:opacity-50">
            {busy ? "Opening checkout" : "Agree and pay"}
          </button>
          {error ? <p className="text-sm text-bone/80">{error}</p> : null}
        </form>
      </div>
    </main>
  );
}
