import type { Metadata } from "next";
import { PragueLegalShell } from "@/components/legal/PragueLegalShell";

export const metadata: Metadata = {
  title: "Colorado Mandate Alignment",
  description: "Colorado SB 24-205 alignment disclosure — CIVITAS GROUP LLC / EXFCT.",
};

export default function LegalCoPage(): JSX.Element {
  return (
    <PragueLegalShell
      title="Colorado · high-risk automation"
      metaLine='JURIS-JURISDICTION-CO-2026 · SB 24-205 classifier · Consequential automation · Impact documentation · May 2026'
      pdfHref="/api/legal/pdf/co"
      pdfFileName="CIVITAS-EXFCT-co.pdf"
    >
      <p className="mt-0">
        Colorado&apos;s high-risk AI framework requires deployers to evidence reasonable care across consequential decisions.
        The FORGE evaluation layer is designed to fingerprint policy conflicts at execution time; Vault retention supplies
        longitudinal proof of matrix application.
      </p>
      <p>
        Obligations for human review, appeal processes, insurer-grade documentation, contractor flows, bias testing artifacts,
        and incident reporting timelines remain obligations of Client as statutory person; Civitas provides substrate-level
        capture only.
      </p>
      <p className="font-legal-meta text-[0.75rem] leading-relaxed text-bone/70">
        Maintain regulatory calendar cross-references — Colorado adopts administrative rules on cadence Civitas monitors for
        product purposes but cannot warrant jurisdictional completeness.
      </p>
    </PragueLegalShell>
  );
}
