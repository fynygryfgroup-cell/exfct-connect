"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import type { PlanInterval, PublicPlanCatalogue } from "@/lib/public-plans";
import { formatUsd } from "@/lib/public-plans";

const STANDARD_RETENTION_DAYS = 1095;

/** Tier + Clearance + add-on configurator. Prices shown come from the public catalogue; the server re-resolves them. */
const ORDER_FAILED = "Your order could not be placed. Try again, or contact sales@rtfct.net.";

const ORDER_ERRORS: Record<string, string> = {
  corporate_email_required: "Use your company email address. Personal email domains cannot sign an order.",
  validation_failed: "Check the company, name and email fields, then try again.",
  invalid_json: "Your order could not be read. Refresh the page and try again.",
  catalogue_unavailable: "Pricing is briefly unavailable. Try again in a few minutes.",
  schedules_not_final: "One of the agreement schedules for this order is still in review, so it cannot be signed yet. Contact sales@rtfct.net and we will send your packet as soon as it is final.",
  signing_not_configured: "Online signing is offline right now. Your order was not placed. Contact sales@rtfct.net or try again later.",
  signing_failed: "The signing packet could not be prepared. Your order was not placed. Try again, or contact sales@rtfct.net.",
  signing_request_failed: "The signing packet could not be prepared. Your order was not placed. Try again, or contact sales@rtfct.net.",
  promotion_code_invalid: "That promotion code is not valid or has expired. Check it, or clear the field to order without it.",
  signature_request_failed: "The signing packet could not be prepared. Your order was not placed. Try again, or contact sales@rtfct.net.",
};

export function OrderConfigurator(props: { catalogue: PublicPlanCatalogue }): JSX.Element {
  const router = useRouter();
  const { catalogue } = props;
  const [base, setBase] = useState(catalogue.record[0]?.base ?? "");
  const [clearance, setClearance] = useState(false);
  const [interval, setInterval] = useState<PlanInterval>("yearly");
  const [tribunal, setTribunal] = useState(false);
  const [forensic, setForensic] = useState(false);
  const [dedicatedInfra, setDedicatedInfra] = useState(false);
  const [retentionInput, setRetentionInput] = useState(String(STANDARD_RETENTION_DAYS));
  const retentionDays = Math.max(STANDARD_RETENTION_DAYS, Math.floor(Number(retentionInput)) || STANDARD_RETENTION_DAYS);
  const [company, setCompany] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [promotionCode, setPromotionCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const recordPlan = catalogue.record.find((p) => p.base === base);
  const clearancePlan = catalogue.clearance.find((p) => p.base === `${base}-plus`) ?? null;
  const plan = clearance && clearancePlan ? clearancePlan : recordPlan;
  const price = plan?.[interval];
  const addon = useMemo(() => catalogue.addons.find((a) => a.base === "tribunal")?.[interval] ?? null, [catalogue.addons, interval]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!price) return;
    setBusy(true);
    setError(null);
    const res = await fetch("/api/onboarding/order", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        planCode: price.code,
        company,
        contactName,
        contactEmail,
        addons: tribunal && addon ? [{ code: addon.code }] : [],
        options: { bundle: false, forensic, dedicatedInfra, retentionDays },
        lead: { source: "connect-order" },
        ...(promotionCode.trim() ? { promotionCode: promotionCode.trim() } : {}),
      }),
    });
    const body = (await res.json().catch(() => ({}))) as { dealId?: string; error?: string };
    setBusy(false);
    if (body.dealId && res.ok) router.push(`/legal/${body.dealId}`);
    else setError(ORDER_ERRORS[body.error ?? ""] ?? ORDER_FAILED);
  }

  const box = "border border-bone/20 p-6";
  const label = "text-xs font-medium uppercase tracking-institutional text-bone/60";
  const toggle = (on: boolean) => `border px-4 py-3 text-left text-xs uppercase tracking-institutional ${on ? "border-accent-gold text-bone" : "border-bone/20 text-bone/60 hover:border-bone/60"}`;

  return (
    <form onSubmit={submit} className="grid gap-px bg-bone/20 lg:grid-cols-[2fr_1fr]">
      <div className="flex flex-col gap-px bg-bone/20">
        <section className={`${box} bg-obsidian`}>
          <h2 className={label}>01 — Record tier</h2>
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            {catalogue.record.map((p) => (
              <button key={p.base} type="button" onClick={() => setBase(p.base)} className={toggle(base === p.base)}>
                <span className="block font-medium text-bone">{p.name}</span>
                <span className="mt-1 block normal-case tracking-normal text-bone/50">{p.fit}</span>
              </button>
            ))}
          </div>
          <div className="mt-4 flex gap-3">
            {(["yearly", "monthly"] as const).map((i) => (
              <button key={i} type="button" onClick={() => setInterval(i)} className={toggle(interval === i)}>
                {i === "yearly" ? "Annual" : "Monthly"}
              </button>
            ))}
          </div>
        </section>
        <section className={`${box} bg-obsidian`}>
          <h2 className={label}>02 — Clearance</h2>
          <button type="button" disabled={!clearancePlan} onClick={() => setClearance(!clearance)} className={`mt-4 ${toggle(clearance)} disabled:opacity-40`}>
            {clearancePlan ? (clearance ? "Clearance selected" : "Add Clearance (Interceptor)") : "Clearance not offered on this tier"}
          </button>
        </section>
        <section className={`${box} bg-obsidian`}>
          <h2 className={label}>03 — Add-ons and riders</h2>
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            <button type="button" disabled={!addon} onClick={() => setTribunal(!tribunal)} className={`${toggle(tribunal)} disabled:opacity-40`}>
              TRIBUNAL{addon ? ` — ${formatUsd(addon.amount)}` : " — not priced"}
            </button>
            <button type="button" onClick={() => setForensic(!forensic)} className={toggle(forensic)}>
              Forensic rider
            </button>
            <button type="button" onClick={() => setDedicatedInfra(!dedicatedInfra)} className={toggle(dedicatedInfra)}>
              Dedicated infrastructure rider
            </button>
          </div>
          <label className="mt-4 flex flex-col text-xs uppercase tracking-institutional text-bone/50">
            Retention (days)
            <input
              type="number"
              min={STANDARD_RETENTION_DAYS}
              step={365}
              value={retentionInput}
              onChange={(e) => setRetentionInput(e.target.value)}
              onBlur={() => setRetentionInput(String(retentionDays))}
              className="mt-1 w-40 border border-bone/30 bg-transparent px-3 py-2 text-sm text-bone"
            />
          </label>
          <p className="mt-2 text-xs text-bone/50">Riders are priced under Pricing Schedule Version 2026.1 and attach to your agreement packet.</p>
        </section>
        <section className={`${box} bg-obsidian`}>
          <h2 className={label}>04 — Signer</h2>
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            {[
              ["Company", company, setCompany, "text"],
              ["Full name", contactName, setContactName, "text"],
              ["Corporate email", contactEmail, setContactEmail, "email"],
            ].map(([l, v, set, type]) => (
              <label key={l as string} className="flex flex-col text-xs uppercase tracking-institutional text-bone/50">
                {l as string}
                <input
                  required
                  type={type as string}
                  value={v as string}
                  onChange={(e) => (set as (x: string) => void)(e.target.value)}
                  className="mt-1 border border-bone/30 bg-transparent px-3 py-2 text-sm normal-case tracking-normal text-bone"
                />
              </label>
            ))}
          </div>
          <label className="mt-3 flex w-full flex-col text-xs uppercase tracking-institutional text-bone/50 md:w-1/3">
            Promotion code (optional)
            <input
              type="text"
              autoComplete="off"
              value={promotionCode}
              onChange={(e) => setPromotionCode(e.target.value)}
              className="mt-1 border border-bone/30 bg-transparent px-3 py-2 text-sm normal-case tracking-normal text-bone"
            />
          </label>
        </section>
      </div>
      <aside className={`${box} flex flex-col bg-obsidian`}>
        <h2 className={label}>Order</h2>
        <p className="mt-4 text-xl font-medium uppercase tracking-institutional text-bone">{plan?.name ?? "—"}</p>
        <p className="mt-2 text-sm text-bone/70">
          {price ? `${formatUsd(price.amount)} / ${interval === "yearly" ? "year" : "month"}` : "—"}
          {tribunal && addon ? ` + TRIBUNAL ${formatUsd(addon.amount)}` : ""}
        </p>
        <button type="submit" disabled={busy || !price} className="mt-auto border border-accent-gold px-6 py-3 text-xs uppercase tracking-institutional text-bone hover:bg-accent-gold hover:text-obsidian disabled:opacity-40">
          {busy ? "Assembling agreement…" : "Assemble agreement"}
        </button>
        {error ? <p className="mt-3 text-xs text-bone/60">{error}</p> : null}
      </aside>
    </form>
  );
}
