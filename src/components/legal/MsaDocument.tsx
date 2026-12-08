import type { ReactNode } from "react";
import type { RtfctConnectTierId } from "@/lib/rtfct-connect-tiers";
import { MSA_V26_MASTER_TEXT_EXCERPT } from "@/lib/legal/msa-v26-master";

export type MsaDocumentProps = {
  /** Checkout context (reserved; canonical excerpt is invariant across tiers). */
  selectedTierId?: RtfctConnectTierId;
  omitOuterShell?: boolean;
  /** Strip outer instrument frame when already inside PragueLegalShell. */
  bare?: boolean;
  pdfHref?: string;
  pdfFileName?: string;
};

const SECTION_HEADERS = new Set([
  "SERVICES & SOVEREIGN DOCTRINE",
  "NEUTRAL STORAGE & ZERO-TELEMETRY",
  "SECURITY & INCIDENT RESPONSE",
  "FEES & PAYMENT",
  "TERM & TERMINATION",
  "INDEMNIFICATION",
  "LIMITATION OF LIABILITY",
  "CONFIDENTIALITY",
  "GENERAL PROVISIONS"
]);

function CanonicalBody(props: { printSurface: boolean }): JSX.Element {
  const { printSurface } = props;

  const h1Cls = printSurface ?
      "font-legal-display text-[13pt] font-normal uppercase tracking-[0.04em] text-black"
    : "font-legal-display text-[1.65rem] font-normal uppercase tracking-[0.04em] leading-tight text-bone md:text-[1.85rem]";

  const sectionCls = printSurface ?
      "mt-8 border-t border-neutral-800 pt-4 font-legal-meta text-[7.5pt] font-normal uppercase tracking-[0.26em] text-black"
    : "mt-10 border-t border-accent-gold/30 pt-5 font-legal-meta text-[0.6875rem] font-normal uppercase tracking-[0.24em] text-accent-gold";

  const clauseCls = printSurface ?
      "font-[family-name:'Times_New_Roman',Times,serif] text-[11pt] leading-[1.5] text-black"
    : "font-sans text-[0.9375rem] leading-[1.78] tracking-[0.012em] text-bone/90";

  const nodes: ReactNode[] = [];
  const lines = MSA_V26_MASTER_TEXT_EXCERPT.split("\n");
  let ki = 0;

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;

    if (line.startsWith("CIVITAS GROUP LLC MASTER SERVICES AGREEMENT")) {
      nodes.push(
        <h1 key={`l-${ki++}`} className={h1Cls}>
          {line}
        </h1>,
      );
      continue;
    }

    if (SECTION_HEADERS.has(line)) {
      nodes.push(
        <h2 key={`l-${ki++}`} className={sectionCls}>
          {line}
        </h2>,
      );
      continue;
    }

    nodes.push(
      <p key={`l-${ki++}`} className={`${clauseCls} mt-4 first:mt-0`}>
        {line}
      </p>,
    );
  }

  return <div>{nodes}</div>;
}

/** Canonical MSA v2.6 excerpt only — Prague Architecture (web); Times body on print omit shell. */
export function MsaDocument(props: MsaDocumentProps): JSX.Element {
  if (props.omitOuterShell) {
    return <CanonicalBody printSurface />;
  }

  if (props.bare) {
    return <CanonicalBody printSurface={false} />;
  }

  return (
    <div className="border-y border-accent-gold/25 bg-obsidian py-12 md:border-x md:border-y-0">
      <div className="mx-auto max-w-[44rem] px-6 md:px-12">
        <CanonicalBody printSurface={false} />
        {props.pdfHref && props.pdfFileName && (
          <div className="mt-8 text-center">
            <a
              href={props.pdfHref}
              download={props.pdfFileName}
              className="font-mono text-sm uppercase tracking-widest text-accent-gold hover:underline"
            >
              DOWNLOAD PDF
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
