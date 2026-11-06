"use client";

import { useState, type ReactNode } from "react";

type Props = {
  trigger: ReactNode;
};

export function LegalProvenanceDialog(props: Props): JSX.Element {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button type="button" className="absolute bottom-0 left-0 w-full border-t border-slate-500/80 text-slate-300 text-xs tracking-widest uppercase py-2 hover:text-white hover:bg-white/5 text-center transition-colors" onClick={() => setOpen(true)}>
        {props.trigger}
      </button>

      {open ?
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-obsidian/90 px-4">
          <div
            aria-modal="true"
            role="dialog"
            className="w-full max-w-xl border border-accent-slate bg-obsidian p-6 text-bone shadow-2xl"
          >
            <nav className="mt-6 flex flex-wrap gap-3 font-mono text-xs uppercase tracking-institutional">
              <a
                className="border border-[#C9A227] px-3 py-2 text-slate-200 transition-colors"
                href="/legal/msa"
              >
                Master Services Agreement
              </a>
              <a
                className="border border-[#C9A227] px-3 py-2 text-slate-200 transition-colors"
                href="/legal/terms"
              >
                Terms of Service
              </a>
              <a
                className="border border-[#C9A227] px-3 py-2 text-slate-200 transition-colors"
                href="/legal/privacy"
              >
                Privacy Policy
              </a>
              <a
                className="border border-[#C9A227] px-3 py-2 text-slate-200 transition-colors"
                href="/legal/cancellation"
              >
                Cancellation Policy
              </a>
            </nav>

            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-mono text-xs uppercase tracking-institutional text-accent-gold">
                  Legal & Provenance
                </p>
                <div className="mt-5 space-y-2 font-mono text-[10px] uppercase tracking-institutional text-slate-400">
                  <p>© 2026 CIVITAS GROUP LLC. All Rights Reserved.</p>
                  <p>A FYNYGRYF GROUP ECOSYSTEM Entity.</p>
                  <p>RTFCT is an evidentiary compliance substrate. Not a provider of legal counsel.</p>
                </div>
              </div>
              <button
                type="button"
                className="font-mono text-xs uppercase tracking-institutional text-accent-slate transition-colors hover:text-accent-gold"
                onClick={() => setOpen(false)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      : null}
    </>
  );
}
