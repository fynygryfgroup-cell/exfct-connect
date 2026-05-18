"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

export function Footer(): JSX.Element {
  const [legalOpen, setLegalOpen] = useState(false);

  return (
    <>
      <footer className="fixed bottom-0 left-0 right-0 z-50 flex h-[var(--shell-footer-h)] items-center justify-between border-t border-slate-700/60 bg-[#0f1f2a]/85 px-8 backdrop-blur-md">
        <Link
          href="/paradigm/2026-avalanche"
          className="flex shrink-0 items-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-gold"
          aria-label="CIVITAS"
        >
          <Image
            src="/CIV-wordmark-white.svg"
            alt="CIVITAS"
            width={1600}
            height={400}
            className="h-12 w-auto max-h-[calc(var(--shell-footer-h)-1.5rem)] object-contain object-left"
          />
        </Link>
        <button
          type="button"
          className="shrink-0 rounded-sm border border-slate-600 bg-slate-800/50 px-4 py-2 font-mono text-xs tracking-widest text-slate-300 transition-colors hover:bg-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-gold"
          onClick={() => setLegalOpen(true)}
        >
          Legal &amp; Provenance
        </button>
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
