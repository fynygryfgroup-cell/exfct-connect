"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";
import {
  connectAnnualCommitmentCents,
  formatUsdAnnualFromCents,
  persistCheckoutForm,
  readPersistedCheckoutForm,
  WHOLESALE_SUB_VAULT_PRICE_CENTS,
} from "@/lib/connect-intake";
import { FunnelPreviousLink } from "@/components/FunnelPreviousLink";
import { CHECKOUT_LAST_STEP_KEY, checkoutStepHref } from "@/lib/checkout-state";
import {
  getRtfctConnectTier,
  RTFCT_CONNECT_TIERS,
  resolveTierIdFromSearchParam,
  tierIdToUrlParam,
  type RtfctConnectAdmin,
  type RtfctConnectTierId,
} from "@/lib/rtfct-connect-tiers";

export default function CheckoutSelectPage(): JSX.Element {
  const router = useRouter();
  const searchParams = useSearchParams();
  const qpTierInitial = resolveTierIdFromSearchParam(searchParams.get("tier"));
  const [tierId, setTierId] = useState<RtfctConnectTierId>(() => qpTierInitial ?? "foundation");
  const [admin, setAdmin] = useState<RtfctConnectAdmin>({ name: "", email: "", company: "" });
  const [wholesaleModalOpen, setWholesaleModalOpen] = useState(false);
  const [wholesaleCount, setWholesaleCount] = useState(0);
  const [formHydrated, setFormHydrated] = useState(false);

  useEffect(() => {
    localStorage.setItem(CHECKOUT_LAST_STEP_KEY, "/checkout/select");
    const persisted = readPersistedCheckoutForm();
    if (persisted) {
      setAdmin(persisted.admin);
      setWholesaleCount(persisted.wholesaleSubVaultCount ?? 0);
    }
    let cancelled = false;
    void fetch("/api/account/me", { credentials: "same-origin" }).then(async (res) => {
      if (cancelled) return;
      if (res.status === 401) {
        const here = window.location.pathname + window.location.search;
        router.replace(`/account/signup?next=${encodeURIComponent(here)}`);
        return;
      }
      const me = (await res.json().catch(() => null)) as { user?: { name: string; email: string }; org?: { name: string } | null } | null;
      if (me?.user) setAdmin({ name: me.user.name, email: me.user.email, company: me.org?.name ?? "" });
      setFormHydrated(true);
    });
    return () => {
      cancelled = true;
    };
  }, [router]);

  useEffect(() => {
    const q = resolveTierIdFromSearchParam(searchParams.get("tier"));
    if (q) setTierId(q);
  }, [searchParams]);

  /** Keep `?tier=` in sync with the selected tier for deep links and funnel resume. */
  useEffect(() => {
    const slug = tierIdToUrlParam(tierId);
    if (searchParams.get("tier") === slug) return;
    router.replace(`/checkout/select?tier=${encodeURIComponent(slug)}`, { scroll: false });
  }, [tierId, router, searchParams]);

  useEffect(() => {
    if (!formHydrated) return;
    persistCheckoutForm({
      admin,
      wholesaleSubVaultCount: wholesaleCount,
    });
  }, [formHydrated, admin, wholesaleCount]);

  function routeToLegalExecution(): void {
    persistCheckoutForm({
      admin,
      wholesaleSubVaultCount: tierId === "sovereign_vault" ? wholesaleCount : 0,
    });
    localStorage.setItem(CHECKOUT_LAST_STEP_KEY, "/checkout/msa");
    setWholesaleModalOpen(false);
    router.push(checkoutStepHref(2, { tier: tierIdToUrlParam(tierId) }));
  }

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (tierId === "sovereign_vault") {
      setWholesaleModalOpen(true);
      return;
    }
    routeToLegalExecution();
  }

  const sovereignTier = getRtfctConnectTier("sovereign_vault");
  const sovereignPreviewAnnual = connectAnnualCommitmentCents({
    tierId: "sovereign_vault",
    admin,
    wholesaleSubVaultCount: sovereignTier ? wholesaleCount : 0,
  });
  const baseSovereignCents = sovereignTier?.amountCents ?? 0;

  return (
    <>
      <form className="px-8 py-12 md:px-12 lg:px-16" onSubmit={submit}>
        <header className="mb-24 max-w-5xl">
          <p className="font-mono text-xs uppercase tracking-institutional text-accent-gold">RTFCT Connect</p>
          <h1 className="mt-6 break-words hyphens-auto font-heading text-3xl md:text-5xl">
            Acquisition Checkpoint
          </h1>
          <p className="mt-8 max-w-3xl text-lg leading-9 text-bone/75">
            Select product posture, identify the accountable administrator, then execute the CIVITAS LLC service schedule before
            treasury routing.
          </p>
        </header>

        <div className="grid grid-cols-1 gap-12 md:grid-cols-2 md:gap-16">
          {RTFCT_CONNECT_TIERS.map((tier) => {
            const isSelected = tier.id === tierId;
            return (
              <label
                key={tier.id}
                className={`flex cursor-pointer flex-col border bg-obsidian p-10 transition-colors ${
                  isSelected ? "border-accent-gold" : "border-accent-slate/30 hover:border-accent-slate/50"
                }`}
              >
                <input
                  className="sr-only"
                  type="radio"
                  name="tier"
                  checked={isSelected}
                  onChange={() => setTierId(tier.id)}
                />
                <span className="font-mono text-[0.65rem] uppercase tracking-institutional text-accent-gold">
                  {tier.ordinal}
                </span>
                <span className="mt-4 break-words font-sans text-3xl font-medium uppercase tracking-wide text-bone md:text-4xl">
                  {tier.name}
                </span>
                <span className="mt-4 font-mono text-lg font-semibold text-accent-gold">{tier.priceLabel}</span>
                <p className="mt-6 text-base leading-loose text-bone/70">{tier.summary}</p>
                <ul className="mt-6 space-y-4 pt-6 text-sm leading-loose text-slate-300">
                  {tier.capabilities.map((item, index) => (
                    <li
                      key={item}
                      className={`pl-1 ${tier.id === "sovereign_vault" && index === 0 ? "font-semibold text-bone" : ""}`}
                    >
                      {item}
                    </li>
                  ))}
                </ul>
              </label>
            );
          })}
        </div>

        <section className="mt-28 max-w-5xl border-t border-accent-slate/30 pt-20">
          <h2 className="font-heading text-2xl font-semibold uppercase tracking-wider text-bone">Admin User</h2>
          <div className="mt-10 grid gap-8 md:grid-cols-3">
            {([
              ["name", "Full name", "text"],
              ["email", "Corporate email", "email"],
              ["company", "Company name", "text"],
            ] as const).map(([key, label, type]) => (
              <label key={key} className="block">
                <span className="font-mono text-xs uppercase tracking-institutional text-accent-gold">{label}</span>
                <input
                  required
                  type={type}
                  readOnly={key !== "name"}
                  className="mt-3 w-full border border-accent-slate/40 bg-obsidian px-4 py-3 text-bone outline-none transition-colors focus:border-accent-gold"
                  value={admin[key]}
                  onChange={(event) => setAdmin((current) => ({ ...current, [key]: event.target.value }))}
                />
              </label>
            ))}
          </div>
          <button
            type="submit"
            className="mt-12 border border-accent-gold px-8 py-4 font-mono text-xs uppercase tracking-institutional text-accent-gold transition-colors hover:bg-accent-gold hover:text-obsidian"
          >
            Continue to MSA
          </button>
          <FunnelPreviousLink className="mt-8 block font-mono text-[0.65rem] uppercase tracking-institutional" />
        </section>
      </form>

      {wholesaleModalOpen && sovereignTier ?
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-obsidian/95 px-4 py-10">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="wholesale-modal-title"
            className="w-full max-w-lg border border-accent-slate bg-obsidian p-8 shadow-2xl"
          >
            <h2 id="wholesale-modal-title" className="font-heading text-xl font-semibold uppercase tracking-wider text-bone">
              WHOLESALE ARCHITECTURE PROVISIONING
            </h2>
            <p className="mt-6 text-sm leading-relaxed text-bone/75">
              Your Sovereign Vault includes the right to provision isolated, white-labeled Sub-Vaults for your enterprise clients.
              Each dedicated Sub-Vault is provisioned at a flat infrastructure rate of $150,000/yr.
            </p>

            <label className="mt-8 block">
              <span className="font-mono text-xs uppercase tracking-institutional text-accent-gold">
                Number of Initial Sub-Vaults to Provision
              </span>
              <div className="mt-3 flex max-w-xs items-center gap-3">
                <button
                  type="button"
                  className="border border-accent-slate px-4 py-3 font-mono text-sm text-bone transition-colors hover:border-accent-gold"
                  onClick={() => setWholesaleCount((c) => Math.max(0, c - 1))}
                  aria-label="Decrease Sub-Vault count"
                >
                  −
                </button>
                <input
                  type="number"
                  min={0}
                  max={500}
                  className="w-full border border-accent-slate bg-obsidian px-4 py-3 text-center font-mono text-sm text-bone outline-none focus:border-accent-gold"
                  value={wholesaleCount}
                  onChange={(event) => {
                    const v = Number.parseInt(event.target.value, 10);
                    setWholesaleCount(Number.isFinite(v) ? Math.min(500, Math.max(0, v)) : 0);
                  }}
                />
                <button
                  type="button"
                  className="border border-accent-slate px-4 py-3 font-mono text-sm text-bone transition-colors hover:border-accent-gold"
                  onClick={() => setWholesaleCount((c) => Math.min(500, c + 1))}
                  aria-label="Increase Sub-Vault count"
                >
                  +
                </button>
              </div>
            </label>

            <div className="mt-8 border border-accent-slate/50 bg-black/20 p-5 font-mono text-xs uppercase tracking-institutional text-bone/80">
              <p>
                Base Sovereign Vault: {formatUsdAnnualFromCents(baseSovereignCents)}
              </p>
              {wholesaleCount > 0 ?
                <p className="mt-2 text-bone/70">
                  {wholesaleCount} Sub-Vault{wholesaleCount === 1 ? "" : "s"} × {formatUsdAnnualFromCents(WHOLESALE_SUB_VAULT_PRICE_CENTS)}
                </p>
              : <p className="mt-2 text-bone/45">No Wholesale Sub-Vault add-ons selected.</p>}
              <p className="mt-4 text-accent-gold">
                Total Annual Commitment: {formatUsdAnnualFromCents(sovereignPreviewAnnual)}
              </p>
            </div>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                className="border border-accent-slate px-6 py-3 font-mono text-xs uppercase tracking-institutional text-bone/70 transition-colors hover:border-accent-gold hover:text-accent-gold"
                onClick={() => setWholesaleModalOpen(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="border border-accent-gold px-6 py-3 font-mono text-xs uppercase tracking-institutional text-accent-gold transition-colors hover:bg-accent-gold hover:text-obsidian"
                onClick={() => routeToLegalExecution()}
              >
                Continue to Legal Execution
              </button>
            </div>
          </div>
        </div>
      : null}
    </>
  );
}
