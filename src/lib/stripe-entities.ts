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
};

export const STRIPE_ENTITIES: readonly StripeEntity[] = [
  { key: "fynygryf", displayName: "FYNYGRYF GROUP LLC", platform: true, lines: ["consulting", "digital-product"] },
  { key: "rtfct", displayName: "CIVITAS GROUP LLC (RTFCT)", platform: false, lines: ["saas", "consulting"] },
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

export function getStripeEntity(key: string): StripeEntity | null {
  return STRIPE_ENTITIES.find((e) => e.key === key) ?? null;
}
