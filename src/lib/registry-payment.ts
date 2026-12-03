import { sendPortalEvent } from "@/lib/portal-events";
import { getRegistryOrder, markRegistryPaid, REGISTRY_INSTRUMENT, REGISTRY_PRODUCT } from "@/lib/registry-orders";

/**
 * Marks a Registry order paid once, then mirrors it into the client portal: the signed MSA,
 * payment, and an active REGULATION_REGISTRY engagement whose slot shows the keys and usage.
 */
export async function completeRegistryPayment(orderId: string, ref: string): Promise<boolean> {
  if (!(await markRegistryPaid(orderId, ref))) return false;
  const o = await getRegistryOrder(orderId);
  if (!o) return true;
  await sendPortalEvent("deal.signed", {
    dealId: o.id,
    company: o.company,
    domain: o.domain,
    planCode: `registry-${o.plan}-monthly`,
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
  await sendPortalEvent("deal.paid", { dealId: o.id });
  await sendPortalEvent("deal.provisioned", {
    dealId: o.id,
    domain: o.domain,
    planCode: `registry-${o.plan}-monthly`,
    interval: "monthly",
    schedules: [],
    retentionDays: 0,
    tenantId: null,
    provisionerResponse: "",
    product: REGISTRY_PRODUCT,
  });
  return true;
}
