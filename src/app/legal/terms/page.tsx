import type { Metadata } from "next";
import { PragueLegalShell } from "@/components/legal/PragueLegalShell";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "Terms of Service for CIVITAS GROUP LLC (doing business as EXFCT).",
};

export default function TermsOfServicePage(): JSX.Element {
  return (
    <PragueLegalShell
      title="Terms of Service"
      metaLine='Document ID TOS-EXFCT-CIV · Class: adhesion terms · Acceptance: browse-wrap & subscription instruments · Revised May 15, 2026'
      pdfHref="/api/legal/pdf/terms"
      pdfFileName="CIVITAS-EXFCT-terms.pdf"
    >
      <p className="mt-0">
        These Terms of Service govern access to EXFCT-marketed surfaces operated by <strong>CIVITAS GROUP LLC</strong>.
        Sovereign-tier deployments additionally reference the executed Master Services Agreement and Service Schedule(s).
      </p>
      <p>
        You warrant authority to bind the named entity. Use of cryptographic evaluation endpoints and evidentiary tooling
        implicates export, sanctions, sanctions-screening diligence, acceptable-use limits, SLA carve-outs enumerated in Master
        terms, indemnity flows keyed to authored Logic Gates, and limitation caps measured against trailing-twelve invoicing.
      </p>
      <p>
        Governing instruments are cited in superseding order where conflict arises: executed Order Form, then MSA/Services
        Schedules, these Terms where applicable for non-Sovereign access, regional addenda solely where executed.
      </p>
      <p className="border-t border-accent-slate/40 pt-5 font-legal-meta text-[0.75rem] leading-relaxed text-bone/60">
        Complete clause-level matrix (commercial licensing, reseller prohibitions until Wholesale Sub-Vault tier, SLA
        non-existence defaults, cryptographic key custody, Vanguard cohort eligibility, carve-outs for fiduciary industries)
        archived for counsel review — export via PDF header linkage.
      </p>
    </PragueLegalShell>
  );
}
