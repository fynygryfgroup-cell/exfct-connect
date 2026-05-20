"use client";

import { FunnelPreviousLink } from "@/components/FunnelPreviousLink";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { MsaAgreementViewer } from "@/components/checkout/MsaAgreementViewer";
import {
  buildConnectIntakeForTierFromStorage,
  connectAnnualCommitmentCents,
  formatUsdAnnualFromCents,
  readPersistedCheckoutForm,
  WHOLESALE_SUB_VAULT_PRICE_CENTS,
  type ConnectIntakeState,
} from "@/lib/connect-intake";
import { checkoutStepHref } from "@/lib/checkout-state";
import { connectCheckoutApiUrl } from "@/lib/connect-client-api";
import { getRtfctConnectTier, parseAdmin, resolveTierIdFromSearchParam, tierIdToUrlParam } from "@/lib/rtfct-connect-tiers";

const LEGAL_KEY = "rtfct.connect.legal";
const MSA_PDF_HREF = "/assets/CIVITAS_MSA_v2.6_May2026.pdf";

type IntakeState = ConnectIntakeState;
type MsaResponseBody = {
  checkout_id?: string;
  legal_executed_at?: string;
  error?: string;
  message?: string | string[];
  upstream_http_status?: number;
  upstream_detail?: string;
};
type SignatureRouteResponseBody = { delivery?: "sent" | "dev_not_configured"; error?: string };

async function readMsaResponse(response: Response): Promise<MsaResponseBody> {
  const text = await response.text();
  if (!text.trim()) return {};

  try {
    return JSON.parse(text) as MsaResponseBody;
  } catch {
    return { error: response.ok ? "invalid_msa_response" : "msa_server_error" };
  }
}

function formatMsaProvisionFailure(body: MsaResponseBody): string {
  const rawMessage = body.message;
  const messageText =
    Array.isArray(rawMessage) ? rawMessage.join("\n")
    : typeof rawMessage === "string" ? rawMessage.trim()
    : "";
  let line = messageText || body.error || "MSA execution failed";
  if (typeof body.upstream_http_status === "number") line += ` (HTTP ${body.upstream_http_status})`;
  const raw = typeof body.upstream_detail === "string" ? body.upstream_detail.trim() : "";
  if (raw.length > 0) {
    try {
      const parsed: unknown = JSON.parse(raw);
      line += `\n${JSON.stringify(parsed, null, 2)}`;
    } catch {
      line += `\n${raw}`;
    }
  }
  return line;
}

export default function CheckoutMsaPage(): JSX.Element {
  const router = useRouter();
  const searchParams = useSearchParams();
  const agreementRef = useRef<HTMLDivElement | null>(null);
  const scrollSentinelRef = useRef<HTMLDivElement | null>(null);
  const [tierFromUrl, setTierFromUrl] = useState<ReturnType<typeof resolveTierIdFromSearchParam>>(null);
  const [intake, setIntake] = useState<IntakeState | null>(null);
  const [signerName, setSignerName] = useState("");
  const [signatoryEmail, setSignatoryEmail] = useState("");
  const [signatoryMessage, setSignatoryMessage] = useState("");
  const [signatureRouted, setSignatureRouted] = useState(false);
  const [riderFileName, setRiderFileName] = useState<string | null>(null);
  const [riderManualReview, setRiderManualReview] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const qsTier = resolveTierIdFromSearchParam(searchParams.get("tier"));
    setTierFromUrl(qsTier);
    if (!qsTier) {
      setIntake(null);
      return;
    }
    const form = readPersistedCheckoutForm();
    setIntake(buildConnectIntakeForTierFromStorage(qsTier, form));
  }, [searchParams]);

  useEffect(() => {
    setScrolled(false);
  }, [tierFromUrl]);

  useEffect(() => {
    const agreement = agreementRef.current;
    const sentinel = scrollSentinelRef.current;
    if (!agreement) return;
    if (agreement.scrollHeight <= agreement.clientHeight + 24) setScrolled(true);
    if (!sentinel) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setScrolled(true);
      },
      { root: agreement, rootMargin: "0px 0px 24px 0px", threshold: 0 },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [intake]);

  function executionBlocker(): string | null {
    if (!intake) return "Checkout context is not ready. Return to Configuration and open this step again.";
    if (!parseAdmin(intake.admin)) return "Administrator contact details are incomplete.";
    if (!scrolled) return "Scroll through the full agreement text before executing.";
    if (!accepted) return "Confirm that you have read and accept the agreement.";
    if (!signerName.trim()) return "Enter your full legal name to execute.";
    return null;
  }

  async function executeInstrument(): Promise<void> {
    const blocker = executionBlocker();
    if (blocker || !intake) {
      setError(blocker);
      return;
    }

    setPending(true);
    setError(null);
    try {
      const response = await fetch(connectCheckoutApiUrl("/api/connect/msa"), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          tierId: intake.tierId,
          admin: intake.admin,
          accepted: true,
          signerName: signerName.trim(),
          wholesaleSubVaultCount: intake.tierId === "sovereign_vault" ? intake.wholesaleSubVaultCount ?? 0 : 0,
        }),
      });
      const body = await readMsaResponse(response);
      if (!response.ok || !body.checkout_id) {
        setError(formatMsaProvisionFailure(body));
        return;
      }
      localStorage.setItem(
        LEGAL_KEY,
        JSON.stringify({
          checkoutId: body.checkout_id,
          legalExecutedAt: body.legal_executed_at,
          signerName: signerName.trim(),
          tierId: intake.tierId,
        }),
      );
      const tierSlug = tierIdToUrlParam(intake.tierId);
      router.push(checkoutStepHref(3, { tier: tierSlug, checkoutId: body.checkout_id }));
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Execution request failed.";
      setError(message);
    } finally {
      setPending(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    void executeInstrument();
  }

  function downloadReviewPdf(): void {
    if (!intake) return;
    const title = "RTFCT Connect MSA - Watermarked Internal Review Copy";
    const lines = [
      title,
      "WATERMARK: INTERNAL REVIEW ONLY - NOT FOR EXECUTION",
      `Contracting Entity: CIVITAS LLC`,
      `Buyer: ${intake.admin.name} / ${intake.admin.company}`,
      `Tier: ${getRtfctConnectTier(intake.tierId)?.name ?? intake.tierId}`,
      "",
      "This review copy is provided for internal purchasing and legal evaluation.",
    ];
    const escaped = lines.map((line) => line.replace(/[()\\]/g, "\\$&")).join(") Tj\n0 -18 Td\n(");
    const stream = `BT /F1 14 Tf 72 740 Td (${escaped}) Tj ET`;
    const objects = [
      "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj",
      "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj",
      "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >> endobj",
      "4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj",
      `5 0 obj << /Length ${stream.length} >> stream\n${stream}\nendstream endobj`,
    ];
    const pdf = `%PDF-1.4\n${objects.join("\n")}\n%%EOF`;
    const url = URL.createObjectURL(new Blob([pdf], { type: "application/pdf" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "RTFCT-Connect-MSA-Watermarked-Review.pdf";
    link.click();
    URL.revokeObjectURL(url);
  }

  async function routeForSignature(): Promise<void> {
    if (!intake || !tierFromUrl) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(signatoryEmail.trim())) {
      setError("Enter a valid signatory email address.");
      return;
    }

    setPending(true);
    setError(null);
    const response = await fetch(connectCheckoutApiUrl("/api/connect/signature-route"), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        tierId: intake.tierId,
        admin: intake.admin,
        signatoryEmail,
        message: signatoryMessage,
      }),
    });
    const body = await readMsaResponse(response) as SignatureRouteResponseBody;
    setPending(false);

    if (!response.ok) {
      setError(body.error || "signature_route_failed");
      return;
    }

    setSignatureRouted(true);
  }

  if (!tierFromUrl || !intake) {
    return (
      <section className="mx-auto max-w-[40rem] border-x border-accent-gold/25 bg-obsidian px-8 py-16 text-bone">
        <h1 className="font-legal-display text-xl font-normal uppercase tracking-[0.08em] text-bone md:text-2xl">
          {!tierFromUrl ? "Product tier missing from URL" : "Checkout context incomplete"}
        </h1>
        <p className="mt-6 font-sans text-sm leading-relaxed text-bone/75">
          {!tierFromUrl ?
            "Open Legal Execution using a tiered link — for example /checkout/msa?tier=sovereign — or return to Configuration to choose one."
          : "Return to Configuration to enter administrator contact details held for this workstation."}
        </p>
        <Link
          className="mt-10 inline-block font-legal-meta text-[0.65rem] uppercase tracking-[0.22em] text-accent-gold underline-offset-8 hover:text-bone"
          href="/checkout/select"
        >
          Return to selection
        </Link>
      </section>
    );
  }

  if (!parseAdmin(intake.admin)) {
    return (
      <section className="mx-auto max-w-[40rem] border-x border-accent-gold/25 bg-obsidian px-8 py-16 text-bone">
        <h1 className="font-legal-display text-xl font-normal uppercase tracking-[0.08em] text-bone md:text-2xl">
          Administrator details required
        </h1>
        <p className="mt-6 font-sans text-sm leading-relaxed text-bone/75">
          Enter name, email, and company on Configuration — they are restored from this browser for legal execution — then open
          this URL again:&nbsp;
          <span className="font-legal-meta text-accent-gold">/checkout/msa?tier={tierIdToUrlParam(tierFromUrl)}</span>
        </p>
        <Link
          className="mt-10 inline-block font-legal-meta text-[0.65rem] uppercase tracking-[0.22em] text-accent-gold underline-offset-8 hover:text-bone"
          href={`/checkout/select?tier=${encodeURIComponent(tierIdToUrlParam(tierFromUrl))}`}
        >
          Continue to Configuration
        </Link>
      </section>
    );
  }

  const tier = getRtfctConnectTier(intake.tierId);
  const snapshot = intake.checkoutSnapshot;
  const cadenceLabel =
    snapshot?.billingCadence === "monthly" || (!snapshot?.billingCadence && tier?.interval === "month")
      ? "Monthly billing"
      : "Annual billing";
  const infraLabel =
    snapshot?.infrastructureType === "multi_tenant" ||
    (!snapshot?.infrastructureType && (tier?.id === "foundation" || tier?.id === "advanced"))
      ? "Multi-tenant architecture"
      : "Single-tenant architecture";
  const wholesaleSubVaultCount = intake.tierId === "sovereign_vault" ? intake.wholesaleSubVaultCount ?? 0 : 0;
  const annualCommitmentCents = connectAnnualCommitmentCents(intake);
  return (
    <form
      className="mx-auto flex w-full max-w-[88rem] flex-col bg-obsidian px-4 py-6 text-bone md:px-8"
      noValidate
      onSubmit={submit}
    >
      <section className="flex min-h-0 flex-col border border-accent-gold/30">
        <header className="border-b border-accent-gold/30 px-6 py-10 md:px-10">
          <p className="font-legal-meta text-[0.65rem] uppercase tracking-[0.26em] text-accent-gold">02 — Legal execution</p>
          <h1 className="mt-4 font-legal-display text-[1.65rem] font-normal leading-snug md:text-[1.9rem]">
            Master Services Agreement
          </h1>
          <p className="mt-4 font-legal-meta text-[0.7rem] leading-relaxed text-bone/70">
            Instrument routing · {(snapshot?.tierName ?? tier?.name ?? "").toUpperCase()}
            {(snapshot?.priceLabel ?? tier?.priceLabel) ? ` · ${snapshot?.priceLabel ?? tier?.priceLabel}` : ""} ·{" "}
            {cadenceLabel}; {infraLabel}
          </p>
          <dl className="mt-10 space-y-3 border-t border-accent-slate/40 pt-8 font-sans text-sm leading-relaxed text-bone/85">
            <div className="flex flex-col gap-1 md:flex-row md:gap-6">
              <dt className="shrink-0 font-legal-meta text-[0.65rem] uppercase tracking-[0.2em] text-accent-gold">Contracting</dt>
              <dd className="font-legal-display text-base">CIVITAS LLC</dd>
            </div>
            <div className="flex flex-col gap-1 md:flex-row md:gap-6">
              <dt className="shrink-0 font-legal-meta text-[0.65rem] uppercase tracking-[0.2em] text-accent-gold">Buyer</dt>
              <dd className="font-sans">
                <span className="font-medium text-bone">{intake.admin.name}</span>
                <span className="text-bone/60"> · </span>
                <span>{intake.admin.company}</span>
              </dd>
            </div>
          </dl>
        </header>

        {tier?.id === "sovereign_vault" ?
          <div className="border-b border-accent-gold/20 px-6 py-6 md:px-10">
            <p className="font-legal-meta text-[0.65rem] uppercase tracking-[0.22em] text-accent-gold">Commercial attestation lane</p>
            <p className="mt-4 font-sans text-sm leading-[1.7] text-bone/82">
              <strong className="font-medium text-bone">Wholesale Sub-Vault add-on.</strong> Units:{" "}
              <span className="font-legal-meta">{wholesaleSubVaultCount}</span>. Add-on infrastructure rate:&nbsp;
              {formatUsdAnnualFromCents(WHOLESALE_SUB_VAULT_PRICE_CENTS)} · Sovereign base:&nbsp;
              {tier ? formatUsdAnnualFromCents(tier.amountCents) : "—"}
            </p>
            <p className="mt-4 font-legal-meta text-[0.72rem] uppercase tracking-[0.14em] text-accent-gold">
              Total annual commitment: {formatUsdAnnualFromCents(annualCommitmentCents)}
            </p>
          </div>
        : null}

        <div className="flex min-h-0 flex-col lg:h-[min(calc(100dvh-14rem),56rem)] lg:max-h-[min(56rem,92vh)] lg:flex-row">
          <div className="flex min-h-0 flex-[13] flex-col border-b border-accent-gold/20 lg:min-w-0 lg:border-b-0 lg:border-r lg:border-accent-gold/20">
            <div className="flex shrink-0 flex-wrap items-baseline justify-between gap-4 px-6 py-4 md:px-8">
              <span className="font-legal-meta text-[0.62rem] uppercase tracking-[0.2em] text-bone/50">Agreement text · v2.6</span>
              <div className="flex flex-wrap gap-6 font-legal-meta text-[0.62rem] uppercase tracking-[0.2em]">
                <a
                  href={MSA_PDF_HREF}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-accent-gold underline-offset-8 hover:text-bone"
                >
                  Download PDF
                </a>
                <button type="button" className="text-bone/60 underline underline-offset-8 hover:text-accent-gold" onClick={downloadReviewPdf}>
                  Watermarked review PDF
                </button>
              </div>
            </div>

            {tier?.id === "sovereign_vault" ?
              <div className="border-t border-accent-slate/30 px-6 py-5 md:px-8">
                <p className="font-legal-display text-[0.95rem] text-bone">Rider uplink (optional)</p>
                <p className="mt-2 font-sans text-sm text-bone/65">
                  Redlines attach for manual treasury review prior to recording execution.
                </p>
                <input
                  className="mt-4 w-full border border-accent-slate/60 bg-transparent px-3 py-2 font-sans text-sm text-bone file:mr-4 file:border-0 file:bg-accent-slate/40 file:px-3 file:py-2 file:font-legal-meta file:text-[0.62rem] file:uppercase file:tracking-[0.2em] file:text-bone"
                  type="file"
                  accept=".pdf,.doc,.docx,.txt,.rtf"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    setRiderFileName(file?.name ?? null);
                    setRiderManualReview(Boolean(file));
                  }}
                />
                {riderManualReview ?
                  <p className="mt-3 font-legal-meta text-[0.65rem] uppercase tracking-[0.18em] text-accent-gold">
                    Rider staged: {riderFileName}
                  </p>
                : null}
              </div>
            : null}

            <div
              ref={agreementRef}
              className="msa-agreement-scrollbar min-h-[min(42vh,26rem)] flex-1 overflow-y-auto overscroll-contain px-6 py-8 md:px-10"
              onScroll={(event) => {
                const target = event.currentTarget;
                if (target.scrollTop + target.clientHeight >= target.scrollHeight - 24) setScrolled(true);
              }}
            >
              <MsaAgreementViewer bare selectedTierId={intake.tierId} />
              <div ref={scrollSentinelRef} className="h-px w-full shrink-0" aria-hidden />
            </div>
          </div>

          <aside className="flex w-full shrink-0 flex-[7] flex-col gap-10 px-6 py-8 md:px-10 lg:max-h-[min(calc(100dvh-14rem),56rem)] lg:min-h-0 lg:overflow-y-auto lg:border-l lg:border-accent-gold/15">
            <div className="space-y-5">
              <div>
                <p className="font-sans text-[1.05rem] text-bone">Direct execution</p>
                <p className="mt-2 font-sans text-sm text-bone/65">Execute only where this browser session holds signatory authority.</p>
              </div>
              <label className="block">
                <span className="font-legal-meta text-[0.62rem] uppercase tracking-[0.2em] text-accent-gold">Full legal name</span>
                <input
                  required
                  className="mt-2 w-full border border-slate-700/60 bg-transparent p-3 font-sans text-sm text-bone outline-none transition-colors focus:border-accent-gold"
                  value={signerName}
                  onChange={(event) => setSignerName(event.target.value)}
                />
              </label>
              <label className="flex gap-3 border border-accent-gold/20 px-4 py-4 font-sans text-sm leading-snug text-bone/82">
                <input
                  required
                  disabled={!scrolled}
                  type="checkbox"
                  checked={accepted}
                  onChange={(event) => setAccepted(event.target.checked)}
                />
                <span>
                  I have read the complete Master Services Agreement text shown here and electronically sign on behalf of{" "}
                  <strong>{intake.admin.company}</strong>.
                  {!scrolled ?
                    <>
                      {" "}
                      Scroll through the instrument to enable acceptance.
                    </>
                  : null}
                </span>
              </label>
              {error ? <p className="whitespace-pre-wrap break-words font-legal-meta text-[0.7rem] text-red-400">{error}</p> : null}
              <button
                disabled={pending}
                type="button"
                onClick={() => void executeInstrument()}
                className={`w-full border border-accent-gold bg-transparent px-4 py-[0.95rem] font-legal-meta text-[0.68rem] uppercase tracking-[0.24em] text-accent-gold transition-colors hover:bg-accent-gold hover:text-obsidian disabled:border-bone/20 disabled:text-bone/35 disabled:hover:bg-transparent ${pending ? "animate-execute-pulse" : ""}`}
              >
                {pending ? "EXECUTING INSTRUMENT..." : "EXECUTE INSTRUMENT"}
              </button>
              <FunnelPreviousLink
                tierSlug={tierIdToUrlParam(intake.tierId)}
                className="block font-legal-meta text-[0.62rem] uppercase tracking-[0.2em]"
              />
            </div>

            <div className="border-t border-accent-slate/40 pt-8">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="min-w-0">
                  <p className="font-sans text-[1.05rem] text-bone">Delegated execution</p>
                  <p className="mt-2 font-sans text-sm text-bone/65">
                    Route custody to counsel; email preserves routing context for this SKU.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={pending}
                  className="shrink-0 font-legal-meta text-[0.58rem] uppercase tracking-[0.22em] text-accent-gold underline-offset-8 hover:text-bone disabled:opacity-45"
                  onClick={() => void routeForSignature()}
                >
                  {pending ? "Routing…" : "Route to Legal"}
                </button>
              </div>
              <label className="mt-6 block">
                <span className="font-legal-meta text-[0.62rem] uppercase tracking-[0.2em] text-accent-gold">Counsel inbox</span>
                <input
                  className="mt-2 w-full border border-slate-700/60 bg-transparent p-3 font-sans text-sm text-bone outline-none focus:border-accent-gold"
                  type="email"
                  value={signatoryEmail}
                  onChange={(event) => {
                    setSignatoryEmail(event.target.value);
                    setSignatureRouted(false);
                  }}
                />
              </label>
              <label className="mt-5 block">
                <span className="font-legal-meta text-[0.62rem] uppercase tracking-[0.2em] text-accent-gold">Internal note (optional)</span>
                <textarea
                  className="mt-2 min-h-24 w-full border border-accent-slate/45 bg-transparent px-3 py-2 font-sans text-sm text-bone outline-none focus:border-accent-gold"
                  placeholder="Context for delegated review."
                  value={signatoryMessage}
                  onChange={(event) => {
                    setSignatoryMessage(event.target.value);
                    setSignatureRouted(false);
                  }}
                />
              </label>
              {signatureRouted ?
                <div className="mt-5 border border-accent-gold/40 px-4 py-5">
                  <p className="font-legal-meta text-[0.62rem] uppercase tracking-[0.22em] text-accent-gold">Pending execution</p>
                  <p className="mt-3 font-sans text-sm leading-relaxed text-bone/75">
                    Routed to {signatoryEmail.trim()} — this session awaits binding confirmation from treasury systems.
                  </p>
                  {signatoryMessage.trim() ?
                    <blockquote className="mt-4 border-l border-accent-gold pl-4 font-sans text-sm italic leading-relaxed text-bone/78">
                      {signatoryMessage.trim()}
                    </blockquote>
                  : null}
                </div>
              : null}
            </div>
          </aside>
        </div>
      </section>
    </form>
  );
}
