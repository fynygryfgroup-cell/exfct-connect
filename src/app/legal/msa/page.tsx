import type { Metadata } from "next";
import { PragueLegalShell } from "@/components/legal/PragueLegalShell";
import { MsaDocument } from "@/components/legal/MsaDocument";

export const metadata: Metadata = {
  title: "Master Services Agreement v2.6",
  description: "CIVITAS LLC Master Services Agreement Version 2.6 (October 2026)",
};

export default function LegalMsaV26Page(): JSX.Element {
  return (
    <PragueLegalShell
      title="Master Services Agreement"
      metaLine='MSA-ID CIV-V2.6-OCT2026 · CIVITAS LLC · Sovereign instrumentation · Exhibit: canonical excerpt §§1–3.2 only'
      pdfHref="/api/legal/pdf/msa"
      pdfFileName="CIVITAS-RTFCT-msa.pdf"
    >
      <MsaDocument bare pdfHref="/api/legal/pdf/msa" pdfFileName="CIVITAS-RTFCT-msa.pdf" />
    </PragueLegalShell>
  );
}
