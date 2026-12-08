import type { Metadata } from "next";
import { PragueLegalShell } from "@/components/legal/PragueLegalShell";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "Privacy Notice for CIVITAS GROUP LLC (doing business as EXFCT).",
};

export default function PrivacyPolicyPage(): JSX.Element {
  return (
    <PragueLegalShell
      title="Privacy Notice"
      metaLine='Document ID PRIVACY-EXFCT-CIV · Class: governance disclosure · Courier distribution channel · Revised May 15, 2026'
      pdfHref="/api/legal/pdf/privacy"
      pdfFileName="CIVITAS-EXFCT-privacy.pdf"
    >
      <p className="mt-0">
        This Privacy Notice describes how <strong>CIVITAS GROUP LLC</strong> (&quot;Civitas,&quot; &quot;we&quot;) collects,
        uses, and discloses certain information where permitted by applicable law — including telemetry necessary to operate
        the EXFCT substrate, evidentiary gateways, billing and contract administration, and security monitoring.
      </p>
      <p>
        We distinguish operational metadata processed for deterministic enforcement from evaluative payloads you route through
        the FORGE under your cryptographic controls. Civitas maintains zero-telemetry claims only where architecture and
        product documentation expressly so state for a given subsystem.
      </p>
      <p>
        You may invoke data subject inquiries or retention questions through contacts published on EXFCT-managed surfaces.
        For audit-grade portability, counsel may utilize the authoritative PDF export linked in the instrument header above.
      </p>
      <p className="border-t border-accent-slate/40 pt-5 font-legal-meta text-[0.75rem] leading-relaxed text-bone/60">
        BINDING TERMS: Regulatory definitions, processor roles, SCC references, RTP sub-processor inventories, MFA policy,
        subpoena escalation protocol, DPIA scaffolding, EXFCT isolation protocol carve-outs — remain under continuous revision.
        Maintain concordance with executed Order Forms and contemporaneous disclosures.
      </p>
    </PragueLegalShell>
  );
}
