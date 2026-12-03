import { placeholderText, type LegalSchedule } from "@/lib/legal/schedules";

/**
 * Channel and Reseller Partner Agreement for Sovereign White Label partners who resell
 * the sovereign vault under their own brand and provision client sub-vaults from the
 * partner portal. Counsel-approved text replaces the placeholder.
 */
export const RESELLER_AGREEMENT: LegalSchedule = {
  id: "reseller-agreement",
  title: "Channel and Reseller Partner Agreement",
  version: "v0.1",
  status: "placeholder",
  text: placeholderText(
    "CHANNEL AND RESELLER PARTNER AGREEMENT",
    "Sovereign White Label resale under the partner's brand: appointment and territory, partner portal provisioning of client sub-vaults (one R2 vault per end client), partner and end-client obligations, brand use, support split, data custody, and termination. Incorporated into and governed by the Master Services Agreement Version 2.6.",
  ),
};
