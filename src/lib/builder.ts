/**
 * Builder: self-serve Record logging bought by card. The buyer accepts the MSA by
 * clickwrap, the signed copy is sealed like a LibreSign packet, and Stripe Checkout
 * takes the first payment; from there the normal deal pipeline provisions it.
 * Builder has no WORM vault: records stay in Clearance on 30-day rolling retention.
 */
import { MSA_V26_MASTER_TEXT_EXCERPT } from "@/lib/legal/msa-v26-master";

export const BUILDER = {
  base: "builder",
  name: "Builder",
  retentionDays: 30,
  maxAgents: 2,
  includedRequests: 50_000,
  includedTokens: 5_000_000,
  includedRegistryChecks: 5_000,
  registryJurisdictions: ["US-FED"],
  support: "Documentation support",
} as const;

export const BUILDER_INSTRUMENT = "MSA_V2_6_BUILDER_CLICKWRAP";

export type BuilderInterval = "monthly" | "yearly";

export const builderPlanCode = (interval: BuilderInterval) => `${BUILDER.base}-${interval}`;

const usd = (cents: number) => `$${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: 0 })}`;

export function builderOrderForm(input: { company: string; interval: BuilderInterval; amountCents: number; orderId: string; date: string }): string {
  return `EXFCT BUILDER ORDER FORM

Order: ${input.orderId}
Provider: CIVITAS GROUP LLC d/b/a EXFCT
Client: ${input.company}
Order date: ${input.date}
Plan: ${BUILDER.name}, billed ${input.interval}, ${usd(input.amountCents)} per ${input.interval === "yearly" ? "year" : "month"} plus applicable tax, charged to the card on file
Services: Record logging through one Clearance tenant
Retention: ${BUILDER.retentionDays}-day rolling retention; no WORM lock
Included each month: ${BUILDER.includedRequests.toLocaleString("en-US")} requests, ${(BUILDER.includedTokens / 1_000_000).toLocaleString("en-US")}M ingested tokens, ${BUILDER.maxAgents} active agents, ${BUILDER.includedRegistryChecks.toLocaleString("en-US")} Regulation Registry checks (${BUILDER.registryJurisdictions.join(", ")} only)
Support: ${BUILDER.support}
Term: renews each period until cancelled; cancellation takes effect at the end of the paid period`;
}

export type ClickwrapSignature = {
  signerName: string;
  signerTitle: string;
  email: string;
  signedAt: string;
  ip: string;
  userAgent: string;
};

/** The sealed copy: Order Form, the MSA it incorporates, then the signature record. */
export function builderSignedCopy(orderForm: string, msaUrl: string, s: ClickwrapSignature, orderId: string): string {
  return `${orderForm}

This Order Form is governed by the CIVITAS GROUP LLC Master Services Agreement version 2.6, published at ${msaUrl}, reproduced below.

---

${MSA_V26_MASTER_TEXT_EXCERPT.trimEnd()}

---

ELECTRONIC SIGNATURE RECORD

Order: ${orderId}
Agreement: EXFCT Builder Order Form and CIVITAS GROUP LLC Master Services Agreement version 2.6
Signed by: ${s.signerName}, ${s.signerTitle}
Email: ${s.email}
Signed at: ${s.signedAt}
IP address: ${s.ip}
Browser: ${s.userAgent}
`;
}
