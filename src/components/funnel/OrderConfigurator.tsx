"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import type { PlanInterval, PublicPlanCatalogue } from "@/lib/public-plans";
import { formatUsd } from "@/lib/public-plans";
import { PRICING_SCHEDULE_VERSION } from "@/lib/legal/schedules";
import type { OrderPreset } from "@/lib/order-preset";

const STANDARD_RETENTION_DAYS = 1095;

/** Tier + Clearance + add-on configurator. Prices shown come from the public catalogue; the server re-resolves them. */
const ORDER_FAILED = "Your order could not be placed. Try again, or contact sales@exfct.com.";

const ORDER_ERRORS: Record<string, string> = {
  corporate_email_required: "Use your company email address. Personal email domains cannot sign an order.",
  validation_failed: "Check the company, name and email fields, then try again.",
  invalid_json: "Your order could not be read. Refresh the page and try again.",
  catalogue_unavailable: "Pricing is briefly unavailable. Try again in a few minutes.",
  schedules_not_final: "One of the agreement schedules for this order is still in review, so it cannot be signed yet. Contact sales@exfct.com and we will send your packet as soon as it is final.",
  signing_not_configured: "Online signing is offline right now. Your order was not placed. Contact sales@exfct.com or try again later.",
  signing_failed: "The signing packet could not be prepared. Your order was not placed. Try again, or contact sales@exfct.com.",
  signing_request_failed: "The signing packet could not be prepared. Your order was not placed. Try again, or contact sales@exfct.com.",
  promotion_code_invalid: "That promotion code is not valid or has expired. Check it, or clear the field to order without it.",
  signature_request_failed: "The signing packet could not be prepared. Your order was not placed. Try again, or contact sales@exfct.com.",
};

export function OrderConfigurator(props: { catalogue: PublicPlanCatalogue; preset?: Partial<OrderPreset> }): JSX.Element {
  const router = useRouter();
  const { catalogue, preset = {} } = props;
  const [base, _setBase] = useState(preset.base ?? catalogue.record[0]?.base ?? "");
  const [clearance, _setClearance] = useState(preset.clearance ?? false);
  const [interval, _setInterval] = useState<PlanInterval>(preset.interval ?? "yearly");
  const [selected, _setSelected] = useState<string[]>(preset.addons ?? []);
  const [retentionInput, setRetentionInput] = useState(String(STANDARD_RETENTION_DAYS));

  // Wrap setters to sync to URL
  const setBase = (value: string) => { _setBase(value); syncToUrl(); };
  const setClearance = (value: boolean) => { _setClearance(value); syncToUrl(); };
  const setInterval = (value: PlanInterval) => { _setInterval(value); syncToUrl(); };
  const setSelected = (value: string[]) => { _setSelected(value); syncToUrl(); };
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
  const clearanceDelta = clearancePlan && recordPlan ? clearancePlan[interval].amount - recordPlan[interval].amount : null;
  const planBase = plan?.base ?? base;
  const offered = useMemo(() => catalogue.addons.filter((a) => a.eligible.includes(planBase)), [catalogue.addons, planBase]);
  const included = useMemo(() => catalogue.addons.filter((a) => a.included.includes(planBase)), [catalogue.addons, planBase]);
  const chosen = offered.filter((a) => selected.includes(a.base));
  const total = (price?.amount ?? 0) + chosen.reduce((sum, a) => sum + a[interval].amount, 0);
  const hasModule = (b: string) => chosen.some((a) => a.base === b) || included.some((a) => a.base === b);
  const toggleAddon = (b: string) => setSelected((s) => (s.includes(b) ? s.filter((x) => x !== b) : [...s, b]));

  /** Sync selection state to URL so it persists across navigation */
  function syncToUrl() {
    const params = new URLSearchParams();
    const planCode = clearance ? `${base}-plus-${interval}` : `${base}-${interval}`;
    params.set("plan", planCode);
    if (selected.length > 0) {
      params.set("addons", selected.join(","));
    }
    router.replace(`/order?${params.toString()}`, { scroll: false });
  }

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
        addons: chosen.map((a) => ({ code: a[interval].code })),
        options: { bundle: false, forensic: hasModule("forensic"), dedicatedInfra: hasModule("dedicated-infra"), retentionDays },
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
  const toggle = (on: boolean) => `border px-4 py-3 text-left text-xs uppercase tracking-institutional ${on ? "border-accent-gold text-bone bg-accent-gold/10" : "border-bone/20 text-bone/60"}`;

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
            {clearancePlan
              ? `${clearance ? "Clearance (+) selected" : "Add Clearance (+)"}${clearanceDelta !== null ? ` — +${formatUsd(clearanceDelta)}` : ""}`
              : "Clearance (+) not offered on this tier"}
          </button>
        </section>
        <section className={`${box} bg-obsidian`}>
          <h2 className={label}>03 — Add-ons</h2>
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            {offered.map((a) => (
              <button key={a.base} type="button" onClick={() => toggleAddon(a.base)} className={toggle(selected.includes(a.base))}>
                <span className="block font-medium text-bone">{a.name}</span>
                <span className="mt-1 block">+{formatUsd(a[interval].amount)}</span>
              </button>
            ))}
            {included.map((a) => (
              <div key={a.base} className={`${toggle(true)} opacity-70`}>
                <span className="block font-medium text-bone">{a.name}</span>
                <span className="mt-1 block">Included</span>
              </div>
            ))}
            {offered.length + included.length === 0 ? <p className="text-xs text-bone/50">No add-ons are offered on this tier.</p> : null}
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
          <p className="mt-2 text-xs text-bone/50">Add-ons are priced under Pricing Schedule Version {PRICING_SCHEDULE_VERSION}, billed on the same invoice as your plan, and their riders attach to your agreement packet.</p>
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
        </p>
        {chosen.map((a) => (
          <p key={a.base} className="mt-1 text-sm text-bone/70">
            + {a.name} {formatUsd(a[interval].amount)}
          </p>
        ))}
        {chosen.length ? (
          <p className="mt-3 text-sm font-medium text-bone">
            Total {formatUsd(total)} / {interval === "yearly" ? "year" : "month"}
          </p>
        ) : null}
        <div className="mt-auto flex gap-4">
          <button type="button" onClick={() => router.back()} className="border border-bone/30 px-6 py-3 text-xs uppercase tracking-institutional text-bone/70 hover:bg-bone/10 disabled:opacity-40">
            BACK
          </button>
          <button type="submit" disabled={busy || !price} className="border border-accent-gold px-6 py-3 text-xs uppercase tracking-institutional text-bone hover:bg-accent-gold hover:text-obsidian disabled:opacity-40">
            {busy ? "Assembling agreement…" : "Assemble agreement"}
          </button>
        </div>
        {error ? <p className="mt-3 text-xs text-bone/60">{error}</p> : null}
      </aside>
    </form>
  );
}
