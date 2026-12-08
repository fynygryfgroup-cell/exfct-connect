import type { Metadata } from "next";
import { PragueLegalShell } from "@/components/legal/PragueLegalShell";

export const metadata: Metadata = {
  title: "Cryptography & Key Custody",
  description: "Cryptographic posture summary — CIVITAS GROUP LLC / EXFCT.",
};

export default function LegalCryptographyPage(): JSX.Element {
  return (
    <PragueLegalShell
      title="Cryptography & key custody"
      metaLine='TECH-CRYPTO-EXFCT-2026 · AES-256-GCM · RSA-OAEP handshake · Client-held private material · Non-waiver of trade secrets'
      pdfHref="/api/briefing/pdf"
      pdfFileName="EXFCT-CRYPTO-SUMMARY.pdf"
    >
      <p className="mt-0">
        Evidentiary telemetry is wrapped under dual-master constructions: evaluation metadata and payload-derived artifacts are
        committed to Vault silos using industry-standard symmetric encryption with envelope protection bound to{" "}
        <strong>client-controlled</strong> asymmetric keys where the product tier so provides.
      </p>
      <p>
        Civitas infrastructure operators are architecturally separated from raw-content comprehension; maintenance access is
        procedural, logged, and subject to contractual confidentiality covenants identical in spirit to those in the executed
        MSA excerpts.
      </p>
      <p>
        Chain-of-custody ledgers hash-link disclosure events; subpoena response limitations are technical and contractual —
        see Master Services Agreement excerpt §§3.1–3.2 for the operative language.
      </p>
      <p className="font-legal-meta text-[0.75rem] leading-relaxed text-bone/70">
        PDF export routes to the EXFCT briefing PDF generator — suitable for ancillary GC packets; cryptographic detail does
        not replace independent cryptographer review for regulated workloads.
      </p>
    </PragueLegalShell>
  );
}
