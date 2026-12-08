"use client";

import { useState } from "react";

const field = "w-full border border-bone/30 bg-transparent px-3 py-2 text-sm text-bone outline-none focus:border-bone";

const ERRORS: Record<string, string> = {
  corporate_email_required: "Use your work email. Free mail domains such as Gmail or Yahoo cannot open a sandbox.",
  domain_used: "Your company domain has already used its sandbox. Each domain gets one, and it cannot be renewed.",
  validation_failed: "Fill in every field and accept the terms.",
  mail_failed_retry: "The activation email could not be sent just now. Please try again in a minute.",
};

/** 10-Day Isolated Sandbox sign-up: no card, corporate email, one per domain. */
export default function SandboxPage(): JSX.Element {
  const [form, setForm] = useState({ name: "", company: "", email: "", accept: false });
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/sandbox/start", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(form) });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (res.ok) setSent(true);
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
        <h1 className="mt-3 text-3xl font-medium uppercase tracking-institutional">10-Day Isolated Sandbox</h1>
        <p className="mt-4 text-sm leading-relaxed text-bone/80">
          Free, no card. Your own Clearance tenant for 240 hours: up to 50,000 requests, 5M tokens, 2 agents and 10,000 Regulation
          Registry checks. When the 240 hours end it is read-only for 24 hours, then purged. One sandbox per company domain; it
          cannot be renewed.
        </p>
        {sent ? (
          <p className="mt-8 text-sm leading-relaxed text-bone">
            Check your inbox at {form.email}. The activation link works once and expires in 24 hours.
          </p>
        ) : (
          <form onSubmit={submit} className="mt-8 space-y-5">
            <label className="block text-xs uppercase tracking-institutional text-bone/60">
              Name
              <input className={`${field} mt-2`} required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoComplete="name" />
            </label>
            <label className="block text-xs uppercase tracking-institutional text-bone/60">
              Company
              <input className={`${field} mt-2`} required value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} autoComplete="organization" />
            </label>
            <label className="block text-xs uppercase tracking-institutional text-bone/60">
              Work email
              <input type="email" className={`${field} mt-2`} required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} autoComplete="email" />
            </label>
            <label className="flex items-start gap-3 text-sm text-bone/80">
              <input type="checkbox" className="mt-1" checked={form.accept} onChange={(e) => setForm({ ...form, accept: e.target.checked })} />
              <span>
                I accept the <a href="/legal/terms" className="underline">Terms of Service</a> and understand the sandbox is purged 24 hours after it ends.
              </span>
            </label>
            <button type="submit" disabled={busy || !form.accept} className="border border-bone/30 px-6 py-3 text-xs uppercase tracking-institutional hover:border-bone disabled:opacity-50">
              {busy ? "Sending" : "Email my activation link"}
            </button>
            {error ? <p className="text-sm text-bone/80">{error}</p> : null}
          </form>
        )}
      </div>
    </main>
  );
}
