"use client";

import { useEffect, useState } from "react";
import { EXFCT_STOREFRONT, storefrontForHost } from "@/lib/storefront";

type Issued = { tenantId: string; key: string; baseUrl: string | null; mode: string; tribunal?: boolean; portalUrl?: string };

const ERRORS: Record<string, string> = {
  invalid_link: "This link is not valid. Check that you opened the full link from the email.",
  link_used_or_expired: "This link has already been used or has expired. Contact ops@exfct.com for a new one.",
  issue_failed_retry: "The key could not be issued just now. The link still works, so try again in a minute.",
};

export default function AccessPage(): JSX.Element {
  const [issued, setIssued] = useState<Issued | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [brandName, setBrandName] = useState(EXFCT_STOREFRONT.brandName);

  useEffect(() => setBrandName(storefrontForHost(window.location.host).brandName), []);

  async function reveal(): Promise<void> {
    setBusy(true);
    setError(null);
    const token = new URLSearchParams(window.location.hash.slice(1)).get("t") ?? "";
    try {
      const res = await fetch("/api/access/claim", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const body = (await res.json()) as Partial<Issued> & { error?: string };
      if (res.ok && body.key && body.tenantId) {
        setIssued(body as Issued);
        window.history.replaceState(null, "", window.location.pathname);
      } else setError(ERRORS[body.error ?? ""] ?? "Something went wrong. Contact ops@exfct.com.");
    } catch {
      setError("Network error. The link still works, so try again.");
    } finally {
      setBusy(false);
    }
  }

  const base = issued?.baseUrl ?? "https://rtfct-interceptor.civitasvault.workers.dev";
  const tribunalExample = issued?.tribunal
    ? `curl ${base}/v1/rtfct/tribunal/actions \\\n  -H "authorization: Bearer ${issued.key}" \\\n  -H "content-type: application/json" \\\n  -d '{"actions":[{"id":"first-action","run":"first-run","agent":"first-agent","step":1,"class":"tool","name":"lookup","status":"ok"}]}'`
    : "";
  const example = issued
    ? `curl ${base}/v1/rtfct/evaluate \\\n  -H "authorization: Bearer ${issued.key}" \\\n  -H "content-type: application/json" \\\n  -d '{"subject":{"type":"service","id":"first-call"},"phase":"pre","segments":["Hello from ${issued.tenantId}"]}'`
    : "";

  return (
    <main className="flex min-h-[70vh] w-full items-center justify-center bg-obsidian px-6 py-16 text-bone">
      <div className="w-full max-w-2xl">
        <p className="text-xs uppercase tracking-institutional text-bone/50">{brandName} Connect</p>
        <h1 className="mt-3 text-3xl font-medium uppercase tracking-institutional">Your Clearance key</h1>
        {!issued ? (
          <>
            <p className="mt-4 text-sm leading-relaxed text-bone/80">
              Your key is shown once, on this page only. We do not keep a copy, so store it somewhere safe before you leave.
            </p>
            <button
              type="button"
              onClick={reveal}
              disabled={busy}
              className="mt-8 border border-bone/30 px-6 py-3 text-xs uppercase tracking-institutional hover:border-bone disabled:opacity-50"
            >
              {busy ? "Issuing" : "Reveal my key"}
            </button>
            {error ? <p className="mt-6 text-sm text-bone/80">{error}</p> : null}
          </>
        ) : (
          <>
            <p className="mt-4 text-sm leading-relaxed text-bone/80">
              Tenant <span className="font-medium text-bone">{issued.tenantId}</span>, watch-only ({issued.mode}) mode. Copy the key now; it will not be shown again.
            </p>
            <pre className="mt-6 overflow-x-auto border border-bone/30 p-4 text-sm text-bone">{issued.key}</pre>
            <h2 className="mt-10 text-xs font-medium uppercase tracking-institutional text-bone/60">Your first call</h2>
            <pre className="mt-4 overflow-x-auto border border-bone/20 p-4 text-xs leading-relaxed text-bone/80">{example}</pre>
            {issued.tribunal ? (
              <>
                <h2 className="mt-10 text-xs font-medium uppercase tracking-institutional text-bone/60">TRIBUNAL: your first agent action</h2>
                <p className="mt-4 text-sm leading-relaxed text-bone/80">
                  The same key reports your agents&apos; tool, data, API and memory actions. Each one is sealed into Record with its causal chain. The Tribunal Python SDK does this in the background; this is the raw call it makes.
                </p>
                <pre className="mt-4 overflow-x-auto border border-bone/20 p-4 text-xs leading-relaxed text-bone/80">{tribunalExample}</pre>
              </>
            ) : null}
            {issued.portalUrl ? (
              <>
                <h2 className="mt-10 text-xs font-medium uppercase tracking-institutional text-bone/60">Next: your client portal</h2>
                <p className="mt-4 text-sm leading-relaxed text-bone/80">
                  Your signed agreement, invoices, meters and the first-record check are in the portal. Sign in, or create your login with the email you signed with.
                </p>
                <a href={issued.portalUrl} className="mt-6 inline-block border border-bone/30 px-6 py-3 text-xs uppercase tracking-institutional hover:border-bone">
                  Continue to your portal
                </a>
              </>
            ) : null}
          </>
        )}
      </div>
    </main>
  );
}
