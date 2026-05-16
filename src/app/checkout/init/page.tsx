"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { type ChangeEvent, type DragEvent, type FormEvent, useCallback, useEffect, useRef, useState } from "react";
import {
  buildConnectIntakeForTierFromStorage,
  readPersistedCheckoutForm,
  type ConnectIntakeState,
} from "@/lib/connect-intake";
import { getRtfctConnectTier, resolveTierIdFromSearchParam, tierIdToUrlParam } from "@/lib/rtfct-connect-tiers";
import { FunnelPreviousLink } from "@/components/FunnelPreviousLink";

const LEGAL_KEY = "rtfct.connect.legal";

type IntakeState = ConnectIntakeState;
type LegalState = { checkoutId: string; legalExecutedAt: string; signerName: string; tierId?: string };

const POLICY_ACCEPT = ".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain";
const BRANDING_ACCEPT = "image/png,image/svg+xml,.svg,.png";

function readJson<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) || "null") as T | null;
  } catch {
    return null;
  }
}

function policyExtOk(file: File): boolean {
  const ext = file.name.includes(".") ? file.name.slice(file.name.lastIndexOf(".") + 1).toLowerCase() : "";
  return ext === "pdf" || ext === "docx" || ext === "txt";
}

function brandingExtOk(file: File): boolean {
  const ext = file.name.includes(".") ? file.name.slice(file.name.lastIndexOf(".") + 1).toLowerCase() : "";
  return ext === "png" || ext === "svg";
}

export default function CheckoutInitPage(): JSX.Element {
  const searchParams = useSearchParams();
  const [intake, setIntake] = useState<IntakeState | null>(null);
  const [legal, setLegal] = useState<LegalState | null>(null);
  const [policyFiles, setPolicyFiles] = useState<File[]>([]);
  const [brandingFile, setBrandingFile] = useState<File | null>(null);
  const [legalComplianceEmail, setLegalComplianceEmail] = useState("");
  const [technicalIntegratorEmail, setTechnicalIntegratorEmail] = useState("");
  const [policyDragOver, setPolicyDragOver] = useState(false);
  const [brandingDragOver, setBrandingDragOver] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [configurationSecured, setConfigurationSecured] = useState(false);
  const policyInputRef = useRef<HTMLInputElement>(null);
  const brandingInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const l = readJson<LegalState>(LEGAL_KEY);
    setLegal(l);
    const tierIdResolved =
      resolveTierIdFromSearchParam(l?.tierId ?? null) ?? resolveTierIdFromSearchParam(searchParams.get("tier"));
    const form = readPersistedCheckoutForm();
    setIntake(tierIdResolved ? buildConnectIntakeForTierFromStorage(tierIdResolved, form) : null);
  }, [searchParams]);

  const tier = intake ? getRtfctConnectTier(intake.tierId) : null;
  const showSovereignBranding = intake?.tierId === "sovereign_vault";

  const checkoutDisplay = searchParams.get("checkout_id") || legal?.checkoutId || "";

  const invalidateSecuredBanner = useCallback(() => {
    setConfigurationSecured(false);
  }, []);

  function mergePolicyFiles(next: readonly File[]): void {
    setConfigurationSecured(false);
    setPolicyFiles((prev) => {
      const map = new Map<string, File>();
      for (const f of prev) map.set(`${f.name}:${f.size}`, f);
      for (const f of next) {
        if (!policyExtOk(f)) continue;
        map.set(`${f.name}:${f.size}`, f);
      }
      return Array.from(map.values()).slice(0, 20);
    });
    setMessage(null);
  }

  function onPolicyInputChange(event: ChangeEvent<HTMLInputElement>): void {
    const list = event.target.files;
    if (list?.length) mergePolicyFiles(Array.from(list));
    event.target.value = "";
  }

  function onBrandingSelected(file: File | null): void {
    setConfigurationSecured(false);
    setBrandingFile(file && brandingExtOk(file) ? file : null);
    setMessage(null);
  }

  function onBrandingInputChange(event: ChangeEvent<HTMLInputElement>): void {
    const f = event.target.files?.[0];
    onBrandingSelected(f ?? null);
    event.target.value = "";
  }

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!intake || !legal) return;
    setPending(true);
    setMessage(null);
    const fd = new FormData();
    fd.append("checkoutId", legal.checkoutId);
    fd.append("tierId", intake.tierId);
    fd.append("legalComplianceEmail", legalComplianceEmail.trim());
    fd.append("technicalIntegratorEmail", technicalIntegratorEmail.trim());
    for (const file of policyFiles) {
      fd.append("policyFiles", file);
    }
    if (showSovereignBranding && brandingFile) fd.append("branding", brandingFile);

    try {
      const response = await fetch("/api/connect/pre-flight-intake", { method: "POST", body: fd });
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      setPending(false);
      if (!response.ok) {
        const hint =
          body.error === "tier_mismatch"
            ? "Checkout tier does not match this session."
            : body.error === "msa_not_found"
              ? "Checkout not found."
              : body.error === "validation_failed"
                ? "Provide both RBAC emails in valid format."
                : body.error?.startsWith("policy_") || body.error?.startsWith("branding_")
                  ? "One or more files could not be accepted. Check formats and sizes."
                  : "Staging save failed.";
        setMessage(hint);
        return;
      }
      setConfigurationSecured(true);
    } catch {
      setPending(false);
      setMessage("Staging save failed.");
    }
  }

  if (!intake || !legal) {
    return (
      <section className="mx-auto max-w-3xl p-10">
        <h1 className="font-heading text-3xl uppercase tracking-wider text-bone">Checkout context required</h1>
        <Link
          className="mt-6 inline-block border border-accent-gold px-5 py-3 font-mono text-xs uppercase tracking-institutional text-accent-gold"
          href="/checkout/select"
        >
          Start checkout
        </Link>
      </section>
    );
  }

  return (
    <form className="mx-auto max-w-7xl space-y-8 px-6 py-10" onSubmit={submit}>
        <div className="grid gap-3 border border-accent-slate bg-obsidian p-6 font-mono text-xs text-bone/70 md:grid-cols-2">
          <p>
            Tier:&nbsp;<span className="text-bone">{tier?.name}</span>
          </p>
          <p>
            Checkout:&nbsp;<span className="text-bone">{checkoutDisplay}</span>
          </p>
          <p>
            Company:&nbsp;<span className="text-bone">{intake.admin.company}</span>
          </p>
          <p>
            MSA:&nbsp;<span className="text-bone">{legal.legalExecutedAt}</span>
          </p>
        </div>

        {configurationSecured ? (
          <div
            className="border border-accent-gold bg-accent-gold/10 px-6 py-4 text-center font-mono text-sm uppercase tracking-institutional text-accent-gold"
            role="status"
          >
            [ CONFIGURATION SECURED ]
          </div>
        ) : null}

        {message ? (
          <p className="border border-red-900/70 bg-red-950/40 px-4 py-3 text-sm text-red-100/95">{message}</p>
        ) : null}

        <div className={`grid gap-6 ${showSovereignBranding ? "lg:grid-cols-3" : "lg:grid-cols-2"}`}>
          {/* Module A */}
          <div className="flex flex-col border border-accent-slate bg-obsidian p-8">
            <p className="font-mono text-[0.65rem] uppercase tracking-institutional text-accent-gold">Module A</p>
            <h3 className="mt-3 font-heading text-lg font-semibold uppercase tracking-wider text-bone">
              Raw policy upload (BYOP)
            </h3>
            <p className="mt-4 grow text-sm leading-relaxed text-bone/65">
              Upload your current AI employee handbooks, IP guidelines, or acceptable use policies. These will be queued
              for the Auto-Converter engine upon vault activation.
            </p>
            <div
              className={`mt-6 cursor-pointer border-2 border-dashed px-5 py-10 text-center transition-colors ${
                policyDragOver ? "border-accent-gold bg-accent-gold/10" : "border-accent-slate bg-[#071018]"
              }`}
              role="presentation"
              onDragEnter={(e: DragEvent) => {
                e.preventDefault();
                e.stopPropagation();
                setPolicyDragOver(true);
              }}
              onDragOver={(e: DragEvent) => {
                e.preventDefault();
                e.stopPropagation();
              }}
              onDragLeave={(e: DragEvent) => {
                e.preventDefault();
                e.stopPropagation();
                setPolicyDragOver(false);
              }}
              onDrop={(e: DragEvent) => {
                e.preventDefault();
                e.stopPropagation();
                setPolicyDragOver(false);
                const dropped = Array.from(e.dataTransfer.files ?? []);
                if (dropped.length) mergePolicyFiles(dropped);
              }}
              onClick={() => policyInputRef.current?.click()}
            >
              <p className="font-mono text-xs uppercase tracking-institutional text-bone">
                Drag and drop PDF, DOCX, or TXT — or browse
              </p>
              <input
                ref={policyInputRef}
                type="file"
                multiple
                accept={POLICY_ACCEPT}
                className="sr-only"
                onChange={onPolicyInputChange}
              />
            </div>
            {policyFiles.length ? (
              <ul className="mt-4 space-y-2 border border-accent-slate p-4 font-mono text-[0.62rem] text-bone/70">
                {policyFiles.map((f) => (
                  <li key={`${f.name}-${f.size}`} className="flex justify-between gap-2">
                    <span className="truncate">{f.name}</span>
                    <span className="shrink-0 text-bone/45">{Math.ceil(f.size / 1024)} KB</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 font-mono text-[0.6rem] text-bone/40">No files queued.</p>
            )}
            <button
              type="button"
              className="mt-4 self-start font-mono text-[0.6rem] uppercase tracking-institutional text-bone/50 underline decoration-accent-slate decoration-1 underline-offset-4 hover:text-accent-gold"
              onClick={() => {
                setPolicyFiles([]);
                invalidateSecuredBanner();
              }}
            >
              Clear policy queue
            </button>
          </div>

          {/* Module B */}
          <div className="flex flex-col border border-accent-slate bg-obsidian p-8">
            <p className="font-mono text-[0.65rem] uppercase tracking-institutional text-accent-gold">Module B</p>
            <h3 className="mt-3 font-heading text-lg font-semibold uppercase tracking-wider text-bone">
              Role-Based Access Control
            </h3>
            <p className="mt-4 text-sm leading-relaxed text-bone/65">
              Define the personnel who will require cryptographic export rights vs. technical gateway configuration
              rights.
            </p>
            <label className="mt-6 block">
              <span className="font-mono text-xs uppercase tracking-institutional text-accent-gold">
                Legal / Compliance administrator email
              </span>
              <input
                required
                type="email"
                autoComplete="email"
                placeholder="counsel@institution.gov"
                className="mt-2 w-full border border-accent-slate bg-obsidian px-4 py-3 text-bone outline-none focus:border-accent-gold"
                value={legalComplianceEmail}
                onChange={(e) => {
                  invalidateSecuredBanner();
                  setLegalComplianceEmail(e.target.value);
                  setMessage(null);
                }}
              />
            </label>
            <label className="mt-4 block">
              <span className="font-mono text-xs uppercase tracking-institutional text-accent-gold">
                Technical integrator email
              </span>
              <input
                required
                type="email"
                autoComplete="email"
                placeholder="integrations@institution.gov"
                className="mt-2 w-full border border-accent-slate bg-obsidian px-4 py-3 text-bone outline-none focus:border-accent-gold"
                value={technicalIntegratorEmail}
                onChange={(e) => {
                  invalidateSecuredBanner();
                  setTechnicalIntegratorEmail(e.target.value);
                  setMessage(null);
                }}
              />
            </label>
            <div className="mt-8 border-l-2 border-accent-slate pl-5">
              <p className="text-sm text-bone/55">
                Engineering path:&nbsp;
                <Link
                  href="/interfaces/developer"
                  className="font-mono text-[0.65rem] uppercase tracking-institutional text-accent-gold transition-colors hover:text-bone focus-visible:outline focus-visible:ring-1 focus-visible:ring-accent-gold"
                >
                  [ Developer Quickstart ➔ ]
                </Link>
              </p>
            </div>
          </div>

          {showSovereignBranding ? (
            <div className="flex flex-col border border-accent-slate bg-obsidian p-8 lg:col-span-1">
              <p className="font-mono text-[0.65rem] uppercase tracking-institutional text-accent-gold">
                Sovereign tier
              </p>
              <h3 className="mt-3 font-heading text-lg font-semibold uppercase tracking-wider text-bone">
                Institutional branding intake
              </h3>
              <p className="mt-4 grow text-sm leading-relaxed text-bone/65">
                Upload your firm&apos;s primary wordmark. This will be cryptographically bound to your generated
                evidentiary PDFs and Chain of Custody reports.
              </p>
              <div
                className={`mt-6 cursor-pointer border-2 border-dashed px-5 py-10 text-center transition-colors ${
                  brandingDragOver ? "border-accent-gold bg-accent-gold/10" : "border-accent-slate bg-[#071018]"
                }`}
                role="presentation"
                onDragEnter={(e: DragEvent) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setBrandingDragOver(true);
                }}
                onDragOver={(e: DragEvent) => {
                  e.preventDefault();
                  e.stopPropagation();
                }}
                onDragLeave={(e: DragEvent) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setBrandingDragOver(false);
                }}
                onDrop={(e: DragEvent) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setBrandingDragOver(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file && brandingExtOk(file)) onBrandingSelected(file);
                }}
                onClick={() => brandingInputRef.current?.click()}
              >
                <p className="font-mono text-xs uppercase tracking-institutional text-bone">
                  Drag PNG or SVG — or browse
                </p>
                <input ref={brandingInputRef} type="file" accept={BRANDING_ACCEPT} className="sr-only" onChange={onBrandingInputChange} />
              </div>
              {brandingFile ? (
                <p className="mt-4 font-mono text-[0.62rem] text-bone/70">
                  Selected:&nbsp;<span className="text-bone">{brandingFile.name}</span>&nbsp;
                  ({Math.ceil(brandingFile.size / 1024)} KB)
                </p>
              ) : (
                <p className="mt-3 font-mono text-[0.6rem] text-bone/40">Optional until portal unlock.</p>
              )}
              {brandingFile ? (
                <button
                  type="button"
                  className="mt-2 self-start font-mono text-[0.6rem] uppercase tracking-institutional text-bone/50 underline decoration-accent-slate decoration-1 underline-offset-4 hover:text-accent-gold"
                  onClick={() => {
                    invalidateSecuredBanner();
                    setBrandingFile(null);
                    if (brandingInputRef.current) brandingInputRef.current.value = "";
                  }}
                >
                  Remove wordmark
                </button>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="flex flex-col gap-6 border border-accent-slate bg-[#0b1a23] px-8 py-8">
          <button
            disabled={pending}
            type="submit"
            className="w-full border-2 border-accent-gold bg-accent-gold px-5 py-[1.1rem] font-mono text-[0.7rem] font-semibold uppercase tracking-institutional text-obsidian shadow-[0_0_28px_rgba(230,206,126,0.18)] transition-opacity hover:opacity-95 disabled:border-accent-gold/50 disabled:bg-transparent disabled:font-normal disabled:text-accent-gold disabled:shadow-none disabled:opacity-50"
          >
            {pending ? "Securing…" : "SECURE STAGING DATA"}
          </button>
          <FunnelPreviousLink
            tierSlug={tierIdToUrlParam(intake.tierId)}
            checkoutId={checkoutDisplay || null}
            className="-mt-2 block text-center font-mono text-[0.65rem] uppercase tracking-institutional md:text-start"
          />
          <p className="text-center font-sans text-base leading-8 text-bone/75 md:text-lg md:leading-9">
            Your dedicated Account Executive from CIVITAS LLC will contact you within 24 hours to initiate the staging
            process.
          </p>
        </div>
      </form>
  );
}
