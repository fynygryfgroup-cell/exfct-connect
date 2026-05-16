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
import { getRtfctConnectTier, parseAdmin, resolveTierIdFromSearchParam, tierIdToUrlParam } from "@/lib/rtfct-connect-tiers";

const LEGAL_KEY = "rtfct.connect.legal";

type IntakeState = ConnectIntakeState;
type MsaResponseBody = {
  checkout_id?: string;
  legal_executed_at?: string;
  error?: string;
  message?: string;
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
  let line = body.message?.trim() || body.error || "MSA execution failed";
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
    if (agreement && agreement.scrollHeight <= agreement.clientHeight + 24) setScrolled(true);
  }, [intake]);

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!intake || !parseAdmin(intake.admin) || !accepted || !scrolled || !signerName.trim()) return;
    setPending(true);
    setError(null);
    const response = await fetch("/api/connect/msa", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        tierId: intake.tierId,
        admin: intake.admin,
        accepted,
        signerName,
        wholesaleSubVaultCount: intake.tierId === "sovereign_vault" ? intake.wholesaleSubVaultCount ?? 0 : 0,
      }),
    });
    const body = await readMsaResponse(response);
    setPending(false);
    if (!response.ok || !body.checkout_id) {
      setError(formatMsaProvisionFailure(body));
      return;
    }
    localStorage.setItem(
      LEGAL_KEY,
      JSON.stringify({
        checkoutId: body.checkout_id,
        legalExecutedAt: body.legal_executed_at,
        signerName,
        tierId: intake.tierId,
      }),
    );
    const tierSlug = tierIdToUrlParam(intake.tierId);
    router.push(
      `/checkout/payment?checkout_id=${encodeURIComponent(body.checkout_id)}&tier=${encodeURIComponent(tierSlug)}`,
    );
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
    const response = await fetch("/api/connect/signature-route", {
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
      <section className="mx-auto max-w-3xl p-10">
        <h1 className="font-heading text-3xl uppercase tracking-wider text-bone">
          {!tierFromUrl ? "Product tier missing from URL" : "Checkout context incomplete"}
        </h1>
        <p className="mt-4 text-sm leading-7 text-bone/65">
          {!tierFromUrl ?
            "Open Legal Execution using a tiered link — for example /checkout/msa?tier=sovereign — or return to Configuration to choose one."
          : "Return to Configuration to enter administrator contact details held for this workstation."}
        </p>
        <Link className="mt-6 inline-block border border-accent-gold px-5 py-3 font-mono text-xs uppercase tracking-institutional text-accent-gold" href="/checkout/select">
          Return to selection
        </Link>
      </section>
    );
  }

  if (!parseAdmin(intake.admin)) {
    return (
      <section className="mx-auto max-w-3xl p-10">
        <h1 className="font-heading text-3xl uppercase tracking-wider text-bone">Administrator details required</h1>
        <p className="mt-4 text-sm leading-7 text-bone/65">
          Enter name, email, and company on Configuration — they are restored from this browser for legal execution — then open this URL again:&nbsp;
          <span className="font-mono text-accent-gold">/checkout/msa?tier={tierIdToUrlParam(tierFromUrl)}</span>
        </p>
        <Link
          className="mt-6 inline-block border border-accent-gold px-5 py-3 font-mono text-xs uppercase tracking-institutional text-accent-gold"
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
    <form className="mx-auto flex w-full max-w-[min(1920px,100%)] flex-col gap-4 px-4 py-4 md:px-10" onSubmit={submit}>
      <section className="flex min-h-0 flex-col border border-accent-slate bg-obsidian">
        <div className="shrink-0 border-b border-accent-slate px-6 py-4">
          <p className="font-mono text-xs uppercase tracking-institutional text-accent-gold">02 / Legal Execution</p>
          <h1 className="mt-2 font-heading text-2xl font-semibold uppercase tracking-wider text-bone">
            Master Services Agreement
          </h1>
        </div>

        <div className="shrink-0 border-b border-accent-slate bg-black/15 px-6 py-4 font-mono text-[0.62rem] uppercase tracking-institutional">
          <p className="text-bone">
            Tier: {(snapshot?.tierName ?? tier?.name ?? "").toUpperCase()} |{" "}
            {snapshot?.priceLabel ?? tier?.priceLabel ?? "—"}
          </p>
          <p className="mt-2 text-bone/55">
            {cadenceLabel} · {infraLabel}
          </p>
        </div>

        <div className="grid shrink-0 gap-px bg-accent-slate md:grid-cols-3">
          <div className="bg-obsidian px-5 py-3">
            <span className="block font-mono text-[0.62rem] uppercase tracking-institutional text-accent-gold">
              Contracting Entity
            </span>
            <strong className="mt-2 block text-sm uppercase tracking-wider text-bone">CIVITAS LLC</strong>
          </div>
          <div className="bg-obsidian px-5 py-3">
            <span className="block font-mono text-[0.62rem] uppercase tracking-institutional text-accent-gold">Buyer</span>
            <strong className="mt-2 block text-sm uppercase tracking-wider text-bone">{intake.admin.name}</strong>
            <span className="mt-1 block text-xs text-bone/50">{intake.admin.company}</span>
          </div>
          <div className="bg-obsidian px-5 py-3">
            <span className="block font-mono text-[0.62rem] uppercase tracking-institutional text-accent-gold">Tier</span>
            <strong className="mt-2 block text-sm uppercase tracking-wider text-bone">
              {snapshot?.tierName ?? tier?.name}
            </strong>
            <span className="mt-1 block font-mono text-xs text-bone/50">
              {snapshot?.priceLabel ?? tier?.priceLabel}
            </span>
          </div>
        </div>

        {tier?.id === "sovereign_vault" ?
          <div className="shrink-0 border-b border-accent-slate bg-obsidian px-5 py-4">
            <span className="block font-mono text-[0.62rem] uppercase tracking-institutional text-accent-gold">
              Service Schedule A — Commercial terms
            </span>
            <p className="mt-3 text-sm leading-7 text-bone/80">
              <span className="font-medium text-bone">Wholesale Sub-Vault add-on.</span> Initial Sub-Vaults to provision:{" "}
              <span className="font-mono text-bone">{wholesaleSubVaultCount}</span>. Per-Sub-Vault infrastructure rate:{" "}
              {formatUsdAnnualFromCents(WHOLESALE_SUB_VAULT_PRICE_CENTS)}. Sovereign Vault base:{" "}
              {tier ? formatUsdAnnualFromCents(tier.amountCents) : "—"}.
            </p>
            <p className="mt-3 font-mono text-sm font-semibold uppercase tracking-institutional text-accent-gold">
              Total annual commitment (sum of Service Schedule line items): {formatUsdAnnualFromCents(annualCommitmentCents)}
            </p>
          </div>
        : null}

        <div className="flex min-h-0 flex-col border-t border-accent-slate lg:h-[min(calc(100dvh-12rem),56rem)] lg:max-h-[min(56rem,92vh)] lg:flex-row">
          {/* Left (~65 %): scrolling agreement */}
          <div className="flex min-h-0 flex-[13] flex-col lg:min-w-0 lg:border-r lg:border-accent-slate">
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-4 border-b border-accent-slate px-5 py-3 font-mono text-xs uppercase tracking-institutional text-bone/55">
              <span>Embedded MSA Viewer</span>
              <div className="flex flex-wrap items-center gap-4">
                <a
                  href="/CIVITAS_MSA_v2.6_May2026.pdf"
                  download="CIVITAS_MSA_v2.6_May2026.pdf"
                  className="text-bone/80 underline decoration-accent-slate underline-offset-4 transition-colors hover:text-accent-gold"
                >
                  Download MSA v2.6 (PDF)
                </a>
                <button
                  type="button"
                  className="text-accent-gold transition-colors hover:text-bone"
                  onClick={downloadReviewPdf}
                >
                  Download Watermarked PDF for Internal Review
                </button>
              </div>
            </div>

            {tier?.id === "sovereign_vault" ?
              <div className="shrink-0 border-b border-accent-slate bg-obsidian p-4">
                <div className="border border-accent-slate bg-black/10 p-4">
                  <p className="font-heading text-sm font-semibold uppercase tracking-wider text-bone">
                    Sovereign Vault Request: Upload Custom Legal Rider
                  </p>
                  <p className="mt-2 text-sm leading-6 text-bone/60">
                    Attach internal redlines, addendums, or rider language. Uploading a rider places the agreement into manual
                    review before execution.
                  </p>
                  <input
                    className="mt-4 w-full border border-accent-slate bg-obsidian px-4 py-3 text-sm text-bone file:mr-4 file:border-0 file:bg-accent-slate file:px-3 file:py-2 file:font-mono file:text-xs file:uppercase file:tracking-institutional file:text-bone"
                    type="file"
                    accept=".pdf,.doc,.docx,.txt,.rtf"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      setRiderFileName(file?.name ?? null);
                      setRiderManualReview(Boolean(file));
                    }}
                  />
                  {riderManualReview ?
                    <p className="mt-3 font-mono text-xs uppercase tracking-institutional text-accent-gold">
                      Manual review state opened: {riderFileName}
                    </p>
                  : null}
                </div>
              </div>
            : null}

            <div
              ref={agreementRef}
              className="msa-agreement-scrollbar min-h-[min(40vh,24rem)] flex-1 overflow-y-auto overscroll-contain bg-[#0b1a23] px-6 py-8"
              onScroll={(event) => {
                const target = event.currentTarget;
                if (target.scrollTop + target.clientHeight >= target.scrollHeight - 24) setScrolled(true);
              }}
            >
              <MsaAgreementViewer selectedTierId={intake.tierId} />
            </div>
          </div>

          {/* Right (~35 %): sticky execution panel */}
          <aside className="flex w-full shrink-0 flex-[7] flex-col gap-6 border-t border-accent-slate bg-obsidian p-5 lg:sticky lg:top-8 lg:max-h-[min(calc(100dvh-12rem),56rem)] lg:min-h-0 lg:overflow-y-auto lg:self-start lg:border-t-0">
            <div className="space-y-3">
              <div>
                <p className="font-heading text-sm font-semibold uppercase tracking-wider text-bone">Direct Execution</p>
                <p className="mt-1 text-sm text-bone/60">
                  Use this path only when the current buyer has authority to bind the agreement.
                </p>
              </div>
              <label className="block">
                <span className="font-mono text-xs uppercase tracking-institutional text-accent-gold">Full legal name</span>
                <input
                  required
                  className="mt-2 w-full border border-accent-slate bg-obsidian px-4 py-3 text-bone outline-none transition-colors focus:border-accent-gold"
                  value={signerName}
                  onChange={(event) => setSignerName(event.target.value)}
                />
              </label>
              <label className="flex gap-3 border border-accent-slate bg-black/10 p-4 text-sm text-bone/80">
                <input
                  required
                  disabled={!scrolled}
                  type="checkbox"
                  checked={accepted}
                  onChange={(event) => setAccepted(event.target.checked)}
                />
                <span>
                  I reviewed the complete Master Services Agreement and incorporated Service Schedule A in full and electronically sign on
                  behalf of {intake.admin.company}.
                  {!scrolled ? " Scroll the agreement viewer (left column) to the end to enable acceptance." : ""}
                </span>
              </label>
              {error ? <p className="break-words whitespace-pre-wrap text-sm text-red-300">{error}</p> : null}
              <button
                disabled={pending || !accepted || !signerName.trim()}
                type="submit"
                className="w-full border-2 border-accent-gold bg-accent-gold px-5 py-[1.1rem] font-mono text-[0.7rem] font-semibold uppercase tracking-institutional text-obsidian shadow-[0_0_28px_rgba(230,206,126,0.18)] transition-opacity hover:opacity-95 disabled:border-accent-gold/50 disabled:bg-transparent disabled:font-normal disabled:text-accent-gold disabled:shadow-none disabled:opacity-50"
              >
                {pending ? "Recording execution..." : "Execute & Proceed"}
              </button>
              <FunnelPreviousLink tierSlug={tierIdToUrlParam(intake.tierId)} className="mt-5 block font-mono text-[0.65rem] uppercase tracking-institutional" />
            </div>

            <div className="border border-accent-slate bg-black/10 p-4">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1">
                  <p className="font-heading text-sm font-semibold uppercase tracking-wider text-bone">Delegated execution</p>
                  <p className="mt-1 text-sm text-bone/60">
                    Route the MSA to counsel on another machine; the emailed link repeats this page with the same product tier query
                    string.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={pending}
                  className="shrink-0 border border-accent-slate/55 px-2 py-1 font-mono text-[0.58rem] leading-tight uppercase tracking-institutional text-bone/70 transition-colors hover:border-accent-gold/70 hover:text-accent-gold disabled:opacity-50 sm:mt-1"
                  onClick={() => void routeForSignature()}
                >
                  {pending ? "Routing…" : "Route MSA to Legal"}
                </button>
              </div>
              <label className="mt-4 block">
                <span className="font-mono text-xs uppercase tracking-institutional text-accent-gold">
                  Signatory Email Address (e.g., General Counsel)
                </span>
                <input
                  className="mt-2 w-full border border-accent-slate bg-obsidian px-4 py-3 text-bone outline-none transition-colors focus:border-accent-gold"
                  type="email"
                  value={signatoryEmail}
                  onChange={(event) => {
                    setSignatoryEmail(event.target.value);
                    setSignatureRouted(false);
                  }}
                />
              </label>
              <label className="mt-4 block">
                <span className="font-mono text-xs uppercase tracking-institutional text-accent-gold">Internal context (Optional)</span>
                <textarea
                  className="mt-2 min-h-24 w-full border border-accent-slate bg-obsidian px-4 py-3 text-bone outline-none transition-colors focus:border-accent-gold"
                  placeholder="e.g., &quot;Sarah, this is the AI compliance substrate we discussed. Please review the attached MSA.&quot;"
                  value={signatoryMessage}
                  onChange={(event) => {
                    setSignatoryMessage(event.target.value);
                    setSignatureRouted(false);
                  }}
                />
              </label>
              {signatureRouted ?
                <div className="mt-4 border border-accent-gold bg-accent-gold/10 p-4">
                  <p className="font-mono text-xs uppercase tracking-institutional text-accent-gold">Pending Execution</p>
                  <p className="mt-2 text-sm leading-6 text-bone/75">
                    A secure execution link has been emailed to {signatoryEmail.trim()}. The current user will be notified once the agreement
                    is bound.
                  </p>
                  {signatoryMessage.trim() ?
                    <blockquote className="mt-3 border-l-2 border-accent-gold pl-4 text-sm italic leading-6 text-bone/80">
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
