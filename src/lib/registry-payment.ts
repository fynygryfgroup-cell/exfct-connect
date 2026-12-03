import { sendPortalEvent } from "@/lib/portal-events";
import { getRegistryOrder, markRegistryPaid, REGISTRY_INSTRUMENT, REGISTRY_PRODUCT } from "@/lib/registry-orders";

/**
 * Marks a Registry order paid once, then mirrors it into the client portal: the signed MSA,
 * payment, and an active REGULATION_REGISTRY engagement whose slot shows the keys and usage.
 * Throws when the portal misses an event, so the Stripe webhook (or the Mercury billing run) retries.
 */
export async function completeRegistryPayment(orderId: string, ref: string, interval: "monthly" | "annual" = "monthly"): Promise<boolean> {
  const changed = await markRegistryPaid(orderId, ref);
  const o = await getRegistryOrder(orderId);
  if (o?.state !== "paid") return changed;
  const signed = await sendPortalEvent("deal.signed", {
    dealId: o.id,
    company: o.company,
    domain: o.domain,
    planCode: `registry-${o.plan}-${interval}`,
    product: REGISTRY_PRODUCT,
    signerName: o.signerName,
    signerEmail: o.email,
    agreement: {
      instrument: REGISTRY_INSTRUMENT,
      schedules: [],
      pricingScheduleVersion: `msa-${o.msaVersion}`,
      envelopeId: o.id,
      fileId: null,
      r2Key: o.r2Key,
      sha256: o.signedSha256,
      byteSize: 0,
      executedAt: o.signedAt,
    },
  });
  const paid = await sendPortalEvent("deal.paid", { dealId: o.id });
  const provisioned = await sendPortalEvent("deal.provisioned", {
    dealId: o.id,
    domain: o.domain,
    planCode: `registry-${o.plan}-${interval}`,
    interval,
    schedules: [],
    retentionDays: 0,
    tenantId: null,
    provisionerResponse: "",
    product: REGISTRY_PRODUCT,
  });
  // The portal dedupes by event id, so a Stripe retry after a failed delivery resends safely.
  for (const r of [signed, paid, provisioned]) if (!r.ok) throw new Error(r.error);
  return changed;
}
