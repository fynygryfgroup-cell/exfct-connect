import type { Metadata } from "next";
import { PragueLegalShell } from "@/components/legal/PragueLegalShell";

export const metadata: Metadata = {
  title: "Texas Mandate Alignment",
  description: "Texas TRAIGA alignment disclosure — CIVITAS GROUP LLC / EXFCT.",
};

export default function LegalTxPage(): JSX.Element {
  return (
    <PragueLegalShell
      title="Texas · prohibited uses & deception"
      metaLine='JURIS-JURISDICTION-TX-2026 · TRAIGA / Chapter 271 §§ / AI governance instrument · May 2026'
      pdfHref="/api/legal/pdf/tx"
      pdfFileName="CIVITAS-EXFCT-tx.pdf"
    >
      <p className="mt-0">
        Texas law restricts certain algorithmic manipulations, deception, and discriminatory deployment pipelines.{" "}
        <strong>EXFCT</strong> encodes policy gates so that counsel-authored prohibitions can be evaluated asynchronously
        prior to reliance on model output; evidentiary exports memorialize dispositions for regulatory defense.
      </p>
      <p>
        Sovereign Vault tiers may require expanded documentation for public-sector adjacent procurement; consult executed
        procurement riders. Civitas maintains technical segregation from state actors and does not waive trade-secret
        protections enumerated in the MSA.
      </p>
      <p className="font-legal-meta text-[0.75rem] leading-relaxed text-bone/70">
        Map TRAIGA revisions to internal policy matrices — instrument text alone does not satisfy agency rulemakings or
        contracting officer checklists.
      </p>
    </PragueLegalShell>
  );
}
