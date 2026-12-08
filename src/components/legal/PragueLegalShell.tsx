import Link from "next/link";
import type { ReactNode } from "react";

export type PragueLegalShellProps = {
  title: string;
  metaLine: string;
  pdfHref: string;
  pdfFileName: string;
  children: ReactNode;
};

/**
 * Institutional “Prague Architecture” shell: obsidian field, bone type, gold rule.
 */
export function PragueLegalShell(props: PragueLegalShellProps): JSX.Element {
  return (
    <div className="min-h-[calc(100vh-8rem)] bg-obsidian text-bone">
      <div className="mx-auto max-w-[48rem] border-x border-accent-gold/25 px-6 py-12 md:px-12 md:py-16">
        <header className="border-b border-accent-gold/40 pb-8">
          <p className="font-legal-meta text-[0.6875rem] uppercase tracking-[0.2em] text-accent-gold">
            EXFCT · CIVITAS GROUP LLC · Institutional instrument
          </p>
          <h1 className="mt-4 font-legal-display text-[1.6rem] font-normal leading-snug tracking-tight text-bone md:text-[1.85rem]">
            {props.title}
          </h1>
          <p className="mt-4 font-legal-meta text-[0.75rem] leading-relaxed text-bone/70">{props.metaLine}</p>
          <div className="mt-8 flex flex-wrap items-center gap-x-10 gap-y-4 border-t border-accent-slate/50 pt-8">
            <Link
              href={props.pdfHref}
              download={props.pdfFileName}
              className="font-legal-meta text-[0.7rem] uppercase tracking-[0.22em] text-accent-gold underline-offset-8 transition-colors hover:text-bone"
            >
              Download PDF
            </Link>
          </div>
        </header>
        <div className="space-y-5 pt-12 font-sans text-[0.9375rem] leading-[1.75] tracking-[0.01em] text-bone/92 [&_strong]:font-medium [&_strong]:text-bone">
          {props.children}
        </div>
      </div>
    </div>
  );
}
