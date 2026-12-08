import type { Metadata } from "next";
import { PragueLegalShell } from "@/components/legal/PragueLegalShell";

export const metadata: Metadata = {
  title: "Return & Cancellation Policy",
  description: "Return and cancellation policy for CIVITAS GROUP LLC (doing business as EXFCT).",
};

export default function CancellationPolicyPage(): JSX.Element {
  return (
    <PragueLegalShell
      title="Return & Cancellation Policy"
      metaLine='POL-CANCEL-CIV-2026 · Procurement instrument · Applies to EXFCT Connect originated orders · Courier distribution'
      pdfHref="/api/legal/pdf/cancellation"
      pdfFileName="CIVITAS-EXFCT-cancellation.pdf"
    >
      <p className="mt-0">
        <strong>CIVITAS GROUP LLC</strong> issues infrastructure and license access under Order Forms that reference this policy
        where Sovereign commercial terms do not supersede with executed schedules.
      </p>
      <p>
        Cryptographic substrate services are deemed delivered upon provisioning of API credentials and activation of the
        evaluation gateway; cancellation after execution may be limited by minimum annual commitment, enterprise invoice
        statutes, and treasury wire holds — each as stated on the applicable Order Form.
      </p>
      <p>
        Refund requests attributable to material service unavailability are governed by carve-outs in the executed MSA;
        informal remedies are escalated through published billing contacts with notice sufficient for counsel review.
      </p>
      <p className="border-t border-accent-slate/40 pt-5 font-legal-meta text-[0.75rem] leading-relaxed text-bone/60">
        Consumer jurisdictions: where non-waivable reversal rights apply, Civitas honors them without disclaimer vitiation.
      </p>
    </PragueLegalShell>
  );
}
