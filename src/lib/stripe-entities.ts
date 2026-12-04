/**
 * Operating companies paid through the one FYNYGRYF GROUP LLC Stripe platform.
 * `platform` is the platform itself (no transfer); every other entity is a
 * connected account (Accounts v2, recipient configuration, Express dashboard)
 * that receives the funds through destination charges.
 */
export type ProductLine = "saas" | "consulting" | "digital-product" | "publication-subscription";

export type StripeEntity = {
  key: string;
  displayName: string;
  platform: boolean;
  lines: readonly ProductLine[];
  /** Connected account this entity pays into, when several products share one company's account. */
  account?: string;
  /** Stripe `metadata.product_line` tag that keeps a product's sales separable on a shared account. */
  productLine?: string;
};

export const STRIPE_ENTITIES: readonly StripeEntity[] = [
  { key: "fynygryf", displayName: "FYNYGRYF GROUP LLC", platform: true, lines: ["consulting", "digital-product"] },
  // Regulation Registry: sold by CIVITAS GROUP LLC, collected on the platform by FYNYGRYF GROUP LLC as billing agent (Registry Terms §6).
  { key: "regulation-registry", displayName: "FYNYGRYF GROUP LLC", platform: true, lines: ["saas"], productLine: "regulation-registry" },
  // EXFCT: sold by CIVITAS GROUP LLC, collected on the platform by FYNYGRYF GROUP LLC as billing agent (EXFCT Terms §6).
  // Until CIVITAS GROUP LLC's own Stripe account is onboarded; set platform back to false to pay it directly.
  { key: "rtfct", displayName: "CIVITAS GROUP LLC", platform: true, lines: ["saas", "consulting"], account: "civitas-group", productLine: "exfct" },
  { key: "rok-engines", displayName: "ROK ENGINES", platform: false, lines: ["saas"] },
  { key: "consulting", displayName: "FYNYGRYF CONSULTING", platform: false, lines: ["consulting"] },
  { key: "publications", displayName: "FYNYGRYF PUBLICATIONS", platform: false, lines: ["digital-product", "publication-subscription"] },
];

/** Stripe Tax product tax codes per line of business. */
export const TAX_CODES: Readonly<Record<ProductLine, string>> = {
  saas: "txcd_10103001", // Software as a service - business use
  consulting: "txcd_20060048", // Consulting services
  "digital-product": "txcd_10302000", // Digital books - downloaded - permanent rights
  "publication-subscription": "txcd_10303000", // Digital periodicals - subscription
};

/** The connected-account identity (Stripe `metadata.entity`) an entity pays into. */
export function accountKey(entity: StripeEntity): string {
  return entity.account ?? entity.key;
}

export function getStripeEntity(key: string): StripeEntity | null {
  return STRIPE_ENTITIES.find((e) => e.key === key) ?? null;
}
