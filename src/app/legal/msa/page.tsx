import type { Metadata } from "next";
import { PragueLegalShell } from "@/components/legal/PragueLegalShell";
import { MsaDocument } from "@/components/legal/MsaDocument";

export const metadata: Metadata = {
  title: "Master Services Agreement v2.6",
  description: "CIVITAS GROUP LLC Master Services Agreement Version 2.6 (October 2026)",
};

export default function LegalMsaV26Page(): JSX.Element {
  return (
    <PragueLegalShell
      title="Master Services Agreement"
      metaLine='MSA-ID CIV-V2.6-OCT2026 · CIVITAS GROUP LLC · Sovereign instrumentation · Exhibit: canonical excerpt §§1–3.2 only'
      pdfHref="/assets/CIVITAS_MSA_v2.6_May2026.pdf"
      pdfFileName="CIVITAS_MSA_v2.6_May2026.pdf"
    >
      <MsaDocument bare pdfHref="/assets/CIVITAS_MSA_v2.6_May2026.pdf" pdfFileName="CIVITAS_MSA_v2.6_May2026.pdf" />
    </PragueLegalShell>
  );
}
