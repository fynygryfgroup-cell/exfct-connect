"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { GlobalSidebar, MobileNavigation } from "@/components/GlobalSidebar";
import { HeaderBriefingShare } from "@/components/HeaderBriefingShare";
import { RtfctHeaderLockup } from "@/components/RtfctHeaderLockup";
import { CHECKOUT_DEFAULT_PATH, CHECKOUT_LAST_STEP_KEY, normalizeCheckoutResumePath } from "@/lib/checkout-state";

function isAcquisitionFunnel(pathname: string): boolean {
  return pathname.startsWith("/checkout");
}

function isSterileSandboxPath(pathname: string): boolean {
  return pathname.startsWith("/risk-intelligence/");
}

function isPrintRoute(pathname: string): boolean {
  return pathname.startsWith("/print/");
}

function PublicShellFooter(): JSX.Element {
  const [legalOpen, setLegalOpen] = useState(false);

  return (
    <>
      <footer className="border-t border-[#1A1A1A] bg-obsidian px-6 py-6 md:px-10">
        <div className="mx-auto flex max-w-6xl items-end justify-between gap-6">
          <Link
            href="/paradigm/2026-avalanche"
            className="block shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-gold"
            aria-label="CIVITAS"
          >
            <Image
              src="/CIV-wordmark-white.svg"
              alt="CIVITAS"
              width={1600}
              height={400}
              className="h-7 w-auto max-w-[min(200px,42vw)] md:h-8"
            />
          </Link>
          <button
            type="button"
            className="shrink-0 font-mono text-[10px] uppercase tracking-wider text-bone/70 underline decoration-accent-slate underline-offset-4 transition-colors hover:text-accent-gold"
            onClick={() => setLegalOpen(true)}
          >
            Legal &amp; Provenance
          </button>
        </div>
      </footer>

      {legalOpen ?
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-obsidian/90 px-4">
          <div
            aria-modal="true"
            role="dialog"
            className="w-full max-w-xl border border-accent-slate bg-obsidian p-6 text-bone shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-mono text-xs uppercase tracking-institutional text-accent-gold">
                  Legal & Provenance
                </p>
                <div className="mt-5 space-y-2 font-mono text-xs uppercase tracking-institutional text-slate-400">
                  <p>© 2026 CIVITAS LLC. All Rights Reserved.</p>
                  <p>A FYNYGRYF GROUP ECOSYSTEM Entity.</p>
                  <p>RTFCT is an evidentiary compliance substrate. Not a provider of legal counsel.</p>
                </div>
              </div>
              <button
                type="button"
                className="font-mono text-xs uppercase tracking-institutional text-accent-slate transition-colors hover:text-accent-gold"
                onClick={() => setLegalOpen(false)}
              >
                Close
              </button>
            </div>

            <nav className="mt-6 flex flex-wrap gap-3 font-mono text-xs uppercase tracking-institutional">
              <a
                className="border border-accent-slate px-3 py-2 text-slate-400 transition-colors hover:border-accent-gold hover:text-accent-gold"
                href="/legal/msa"
              >
                Master Services Agreement
              </a>
              <a
                className="border border-accent-slate px-3 py-2 text-slate-400 transition-colors hover:border-accent-gold hover:text-accent-gold"
                href="/legal/terms"
              >
                Terms of Service
              </a>
              <a
                className="border border-accent-slate px-3 py-2 text-slate-400 transition-colors hover:border-accent-gold hover:text-accent-gold"
                href="/legal/privacy"
              >
                Privacy Policy
              </a>
              <a
                className="border border-accent-slate px-3 py-2 text-slate-400 transition-colors hover:border-accent-gold hover:text-accent-gold"
                href="/legal/cancellation"
              >
                Cancellation Policy
              </a>
            </nav>
          </div>
        </div>
      : null}
    </>
  );
}

export function SiteShell(props: { children: ReactNode }): JSX.Element {
  const pathname = usePathname();
  const sterile = isSterileSandboxPath(pathname);
  const printRoute = isPrintRoute(pathname);
  const acquisition = isAcquisitionFunnel(pathname);
  const [initializeHref, setInitializeHref] = useState(CHECKOUT_DEFAULT_PATH);

  useEffect(() => {
    if (sterile || printRoute) return;
    if (acquisition) {
      localStorage.setItem(CHECKOUT_LAST_STEP_KEY, pathname);
      setInitializeHref(pathname);
      return;
    }

    setInitializeHref(normalizeCheckoutResumePath(localStorage.getItem(CHECKOUT_LAST_STEP_KEY)));
  }, [sterile, printRoute, acquisition, pathname]);

  if (sterile) {
    return (
      <div className="min-h-screen bg-[#fcfcfc] text-neutral-950 antialiased">
        <main className="mx-auto max-w-3xl px-6 py-14">{props.children}</main>
      </div>
    );
  }

  if (printRoute) {
    return (
      <div className="min-h-screen bg-zinc-200 text-black antialiased print:bg-white">
        <main className="mx-auto max-w-none px-4 py-8 print:p-0 print:m-0">{props.children}</main>
      </div>
    );
  }

  return (
    <div className="grid h-screen grid-rows-[1.2in_minmax(0,1fr)_1.25in] overflow-hidden bg-obsidian">
      <header className="relative z-50 border-b border-accent-slate bg-obsidian px-2 py-[14px] text-bone md:px-3">
        {acquisition ? (
          <div className="absolute left-7 top-1/2 flex max-w-[calc(100%-10rem)] -translate-y-1/2 flex-col gap-4 sm:flex-row sm:items-end sm:gap-10">
            <Link
              href="/"
              className="block shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-gold"
              aria-label="RTFCT home"
            >
              <RtfctHeaderLockup variant="onDark" />
            </Link>
            <Link
              href="/"
              className="shrink-0 font-mono text-xs uppercase tracking-institutional text-accent-slate transition-colors hover:text-accent-gold focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-gold"
            >
              &lt; Return to Platform Overview
            </Link>
          </div>
        ) : (
          <Link
            href="/paradigm/2026-avalanche"
            className="absolute left-7 top-1/2 block -translate-y-1/2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-gold"
            aria-label="RTFCT home"
          >
            <RtfctHeaderLockup variant="onDark" />
          </Link>
        )}
        {acquisition ? (
          <div className="absolute right-10 top-1/2 hidden -translate-y-1/2 font-mono text-[0.65rem] uppercase tracking-institutional text-bone/45 md:block">
            Secure Acquisition Environment
          </div>
        ) : (
          <div className="absolute right-0 top-0 flex items-start">
            <HeaderBriefingShare />
            <Link
              href={initializeHref}
              className="border border-accent-gold px-5 py-3.5 font-mono text-xs uppercase tracking-institutional text-accent-gold transition-colors hover:bg-accent-gold hover:text-obsidian focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-gold"
            >
              Initialize Substrate
            </Link>
            <MobileNavigation />
          </div>
        )}
      </header>

      <div className="min-h-0 bg-obsidian md:flex">
        {!acquisition ? <GlobalSidebar /> : null}
        <main className="scrollbar-none flex min-h-0 min-w-0 flex-1 flex-col overflow-x-hidden overflow-y-auto overscroll-contain bg-obsidian text-bone">
          {props.children}
        </main>
      </div>

      <PublicShellFooter />
    </div>
  );
}
