"use client";

import { useState } from "react";

type Issued = {
  tenantId: string;
  key: string;
  baseUrl: string | null;
  expiresAt: string;
  graceEndsAt: string;
  limits: { requests: number; tokens: number; agents: number; registryChecks: number };
};

const ERRORS: Record<string, string> = {
  invalid_link: "This link is not valid. Check that you opened the full link from the email.",
  link_used_or_expired: "This link has already been used or has expired. Request a new one from the sandbox page if your sandbox was never activated.",
  domain_used: "Your company domain has already used its sandbox. Each domain gets one, and it cannot be renewed.",
  issue_failed_retry: "The sandbox could not be created just now. The link still works, so try again in a minute.",
};

const when = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

export default function SandboxActivatePage(): JSX.Element {
  const [issued, setIssued] = useState<Issued | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function activate(): Promise<void> {
    setBusy(true);
    setError(null);
    const token = new URLSearchParams(window.location.hash.slice(1)).get("t") ?? "";
    try {
      const res = await fetch("/api/sandbox/activate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token }) });
      const body = (await res.json()) as Partial<Issued> & { error?: string };
      if (res.ok && body.key) {
        setIssued(body as Issued);
        window.history.replaceState(null, "", window.location.pathname);
      } else setError(ERRORS[body.error ?? ""] ?? "Something went wrong. Please try again.");
    } catch {
      setError("Network error. The link still works, so try again.");
    } finally {
      setBusy(false);
    }
  }

  const base = issued?.baseUrl ?? "https://gateway.exfct.com";
  const example = issued
    ? `curl ${base}/v1/rtfct/evaluate \\\n  -H "authorization: Bearer ${issued.key}" \\\n  -H "content-type: application/json" \\\n  -d '{"subject":{"type":"service","id":"first-call"},"phase":"pre","segments":["Hello from ${issued.tenantId}"]}'`
    : "";

  return (
    <main className="flex min-h-[70vh] w-full items-center justify-center bg-obsidian px-6 py-16 text-bone">
      <div className="w-full max-w-2xl">
        <p className="text-xs uppercase tracking-institutional text-bone/50">EXFCT Connect</p>
        <h1 className="mt-3 text-3xl font-medium uppercase tracking-institutional">Activate your sandbox</h1>
        {!issued ? (
          <>
            <p className="mt-4 text-sm leading-relaxed text-bone/80">
              Activating starts the 240-hour clock and shows your Clearance key once. We do not keep a copy.
            </p>
            <button type="button" onClick={activate} disabled={busy} className="mt-8 border border-bone/30 px-6 py-3 text-xs uppercase tracking-institutional hover:border-bone disabled:opacity-50">
              {busy ? "Activating" : "Activate and show my key"}
            </button>
            {error ? <p className="mt-6 text-sm text-bone/80">{error}</p> : null}
          </>
        ) : (
          <>
            <p className="mt-4 text-sm leading-relaxed text-bone/80">
              Tenant <span className="font-medium text-bone">{issued.tenantId}</span>. Copy the key now; it will not be shown again.
            </p>
            <pre className="mt-6 overflow-x-auto border border-bone/30 p-4 text-sm text-bone">{issued.key}</pre>
            <p className="mt-6 text-sm leading-relaxed text-bone/80">
              Runs until {when(issued.expiresAt)}, read-only until {when(issued.graceEndsAt)}, then purged. Includes{" "}
              {issued.limits.requests.toLocaleString("en-US")} requests, {(issued.limits.tokens / 1_000_000).toLocaleString("en-US")}M tokens,{" "}
              {issued.limits.agents} agents and {issued.limits.registryChecks.toLocaleString("en-US")} Regulation Registry checks.
            </p>
            <h2 className="mt-10 text-xs font-medium uppercase tracking-institutional text-bone/60">Your first call</h2>
            <pre className="mt-4 overflow-x-auto border border-bone/20 p-4 text-xs leading-relaxed text-bone/80">{example}</pre>
          </>
        )}
      </div>
    </main>
  );
}
