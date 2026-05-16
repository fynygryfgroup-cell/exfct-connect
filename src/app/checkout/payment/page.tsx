"use client";

import { FunnelPreviousLink } from "@/components/FunnelPreviousLink";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";
import {
  buildConnectIntakeForTierFromStorage,
  readPersistedCheckoutForm,
  type ConnectIntakeState,
} from "@/lib/connect-intake";
import { getRtfctConnectTier, resolveTierIdFromSearchParam, tierIdToUrlParam } from "@/lib/rtfct-connect-tiers";

const LEGAL_KEY = "rtfct.connect.legal";

type LegalState = { checkoutId: string; legalExecutedAt: string; signerName: string; tierId?: string };

type WireResponse = {
  ok?: boolean;
  error?: string;
  wire_request_id?: string;
  email_dispatch?: string;
};

function readJson<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) || "null") as T | null;
  } catch {
    return null;
  }
}

export default function CheckoutPaymentPage(): JSX.Element {
  const searchParams = useSearchParams();
  const [intake, setIntake] = useState<ConnectIntakeState | null>(null);
  const [legal, setLegal] = useState<LegalState | null>(null);
  const [corporateEmail, setCorporateEmail] = useState("");
  const [entityName, setEntityName] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    const l = readJson<LegalState>(LEGAL_KEY);
    setLegal(l);
    const tierIdResolved =
      resolveTierIdFromSearchParam(searchParams.get("tier")) ?? resolveTierIdFromSearchParam(l?.tierId ?? null);
    const form = readPersistedCheckoutForm();
    if (tierIdResolved) {
      const built = buildConnectIntakeForTierFromStorage(tierIdResolved, form);
      setIntake(built);
      setEntityName((prev) => (prev.trim() ? prev : built.admin.company.trim()));
      setCorporateEmail((prev) => (prev.trim() ? prev : built.admin.email.trim()));
    } else {
      setIntake(null);
    }
  }, [searchParams]);

  async function submitWireRequest(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!intake) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(corporateEmail.trim())) {
      setError("Enter a valid corporate email address.");
      return;
    }
    if (!entityName.trim() || entityName.trim().length < 2) {
      setError("Enter the legal entity name.");
      return;
    }

    setPending(true);
    setError(null);
    let responseBody: WireResponse;
    try {
      const response = await fetch("/api/connect/wire-provisioning-request", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          corporateEmail: corporateEmail.trim(),
          entityName: entityName.trim(),
          tierId: intake.tierId,
          msaCheckoutId: legal?.checkoutId ?? null,
        }),
      });
      responseBody = (await response.json()) as WireResponse;
      setPending(false);
      if (!response.ok || !responseBody.ok) {
        setError(responseBody.error || "wire_request_failed");
        return;
      }
      setSuccess(true);
    } catch {
      setPending(false);
      setError("wire_request_failed");
    }
  }

  if (!intake) {
    return (
      <section className="mx-auto max-w-3xl p-10">
        <h1 className="font-heading text-3xl uppercase tracking-wider text-bone">Product tier required</h1>
        <p className="mt-4 text-sm leading-7 text-bone/65">
          Open Provisioning Request with a tier selected — e.g. <span className="font-mono text-accent-gold">/checkout/payment?tier=foundation</span>{" "}
          — or return to tier selection.
        </p>
        <Link
          className="mt-6 inline-block border border-accent-gold px-5 py-3 font-mono text-xs uppercase tracking-institutional text-accent-gold"
          href="/checkout/select"
        >
          Tier selection
        </Link>
      </section>
    );
  }

  const tier = getRtfctConnectTier(intake.tierId);
  const tierSlug = tierIdToUrlParam(intake.tierId);

  if (success) {
    return (
      <section className="mx-auto max-w-2xl px-6 py-16">
        <div className="border border-accent-gold/40 bg-[#0b1a23] px-8 py-10">
          <p className="font-mono text-[0.65rem] uppercase tracking-institutional text-accent-gold">Treasury queue</p>
          <h1 className="mt-4 font-heading text-2xl uppercase tracking-wider text-bone md:text-3xl">
            Provisioning request received.
          </h1>
          <p className="mt-6 text-sm leading-8 text-bone/85">
            Awaiting Treasury Clearance. Wire instructions have been dispatched to your corporate email.
          </p>
          <p className="mt-4 text-sm leading-7 text-bone/60">
            Card and automated card checkout are not used for this path. The Digital Execution Ledger (Order Form) is issued only after
            funds clear — your intake is recorded as pending wire transfer.
          </p>
          <Link
            className="mt-10 inline-block border border-accent-slate px-5 py-3 font-mono text-xs uppercase tracking-institutional text-bone transition-colors hover:border-accent-gold hover:text-accent-gold"
            href="/"
          >
            Return to platform overview
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-4xl px-6 py-12">
      <div className="border border-accent-slate bg-obsidian">
        <div className="border-b border-accent-slate bg-[#0b1a23] px-8 py-10 md:px-12 md:py-14">
          <p className="font-mono text-[0.65rem] uppercase tracking-institutional text-accent-gold">03 / Treasury &amp; provisioning</p>
          <h1 className="mt-6 font-heading text-3xl font-semibold uppercase tracking-[0.2em] text-bone md:text-4xl">
            Request substrate provisioning
          </h1>
          <p className="mt-8 max-w-2xl text-base leading-8 text-bone/80 md:text-lg md:leading-9">
            Institutional wire transfer only. Submit your corporate contact and entity. CIVITAS LLC treasury will email formal invoice and
            wire instructions to the address you provide.
          </p>
        </div>

        <div className="grid gap-px border-b border-accent-slate bg-accent-slate md:grid-cols-2">
          <div className="bg-obsidian p-8 md:p-10">
            <p className="font-mono text-[0.62rem] uppercase tracking-institutional text-accent-gold">Commercial posture</p>
            <p className="mt-4 font-mono text-xs uppercase tracking-institutional text-bone/45">{tier?.ordinal}</p>
            <h2 className="mt-2 font-heading text-2xl uppercase tracking-wider text-bone">{tier?.name}</h2>
            <p className="mt-2 font-mono text-sm text-accent-gold">{tier?.priceLabel}</p>
          </div>
          <div className="border-t border-accent-slate bg-obsidian p-8 md:border-t-0 md:border-l md:p-10">
            <p className="font-mono text-[0.62rem] uppercase tracking-institutional text-accent-gold">Reference</p>
            <p className="mt-4 font-mono text-xs text-bone/50">
              {legal?.checkoutId ?
                <>MSA execution ID (if applicable): <span className="text-bone">{legal.checkoutId}</span></>
              : "Complete Legal Execution on step 02 if your program requires an executed MSA before treasury routing."}
            </p>
          </div>
        </div>

        <form className="p-8 md:p-12" onSubmit={(event) => void submitWireRequest(event)}>
          <p className="font-mono text-[0.62rem] uppercase tracking-institutional text-accent-gold">Wire intake</p>
          <p className="mt-3 text-sm text-bone/60">
            Stripe card checkout is bypassed. Submission records status{" "}
            <span className="font-mono text-bone/80">PENDING_WIRE_TRANSFER</span> for treasury underwriting.
          </p>

          <label className="mt-8 block">
            <span className="font-mono text-xs uppercase tracking-institutional text-accent-gold">Corporate email</span>
            <input
              required
              type="email"
              autoComplete="email"
              className="mt-2 w-full border border-accent-slate bg-[#0b1a23] px-4 py-3 text-bone outline-none transition-colors focus:border-accent-gold"
              value={corporateEmail}
              onChange={(event) => setCorporateEmail(event.target.value)}
            />
          </label>

          <label className="mt-6 block">
            <span className="font-mono text-xs uppercase tracking-institutional text-accent-gold">Legal entity name</span>
            <input
              required
              type="text"
              className="mt-2 w-full border border-accent-slate bg-[#0b1a23] px-4 py-3 text-bone outline-none transition-colors focus:border-accent-gold"
              value={entityName}
              onChange={(event) => setEntityName(event.target.value)}
            />
          </label>

          <label className="mt-6 block">
            <span className="font-mono text-xs uppercase tracking-institutional text-accent-gold">Selected tier</span>
            <input
              readOnly
              type="text"
              className="mt-2 w-full cursor-not-allowed border border-accent-slate bg-black/20 px-4 py-3 text-bone/90"
              value={tier?.name ?? intake.tierId}
            />
          </label>

          {error ? <p className="mt-6 text-sm text-red-300">{error}</p> : null}

          <button
            disabled={pending}
            type="submit"
            className="mt-10 w-full border border-accent-gold bg-accent-gold px-6 py-5 font-mono text-xs uppercase tracking-institutional text-obsidian transition-opacity hover:opacity-90 disabled:border-accent-slate disabled:bg-transparent disabled:text-accent-gold disabled:opacity-50"
          >
            {pending ? "Submitting request..." : "[ SUBMIT PROVISIONING REQUEST ➔ ]"}
          </button>
          <FunnelPreviousLink tierSlug={tierSlug} className="mt-8 block font-mono text-[0.65rem] uppercase tracking-institutional" />
        </form>
      </div>
    </section>
  );
}
