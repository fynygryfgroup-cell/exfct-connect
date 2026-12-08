import type { Metadata } from "next";
import { PragueLegalShell } from "@/components/legal/PragueLegalShell";

export const metadata: Metadata = {
  title: "California Mandate Alignment",
  description: "California AB 2013 & SB 942 alignment disclosure — CIVITAS GROUP LLC / EXFCT.",
};

export default function LegalCaPage(): JSX.Element {
  return (
    <PragueLegalShell
      title="California · transparency & provenance"
      metaLine='JURIS-JURISDICTION-CA-2026 · Training-data transparency (AB 2013) · Latent-content provenance (SB 942) · Instrument date: May 2026'
      pdfHref="/api/legal/pdf/ca"
      pdfFileName="CIVITAS-EXFCT-ca.pdf"
    >
      <p className="mt-0">
        California law imposes disclosure and provenance duties on deployers of automated decision systems and AI-generated
        communicative material. <strong>EXFCT</strong> furnishes deterministic logging, cryptographically bound evidentiary
        exports, and Vault retention postures designed to support counsel in satisfying those duties when properly configured.
      </p>
      <p>
        Client remains solely responsible for configuring Logic Gates, supervising model selection, and aligning internal
        disclosures to AB 2013 / SB 942 text as amended. Civitas does not provide legal advice; instrumentation is technical
        scaffolding only.
      </p>
      <p className="font-legal-meta text-[0.75rem] leading-relaxed text-bone/70">
        Coordinate impact assessments, vendor DPAs, contractor notice flows, union consultation, and DPIA artifacts with
        California privacy counsel — this page is a briefing surface, not exhaustive compliance advice.
      </p>
    </PragueLegalShell>
  );
}
