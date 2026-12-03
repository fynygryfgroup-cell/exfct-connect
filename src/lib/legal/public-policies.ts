import { placeholderText, type LegalSchedule } from "@/lib/legal/schedules";

/**
 * Public-site instruments that sit beside the existing Terms of Service and Privacy
 * Policy pages. Standalone, never in the signing packet; counsel-approved text replaces
 * each placeholder before any of them is published.
 */
export const ACCEPTABLE_USE_POLICY: LegalSchedule = {
  id: "acceptable-use",
  title: "Acceptable Use Policy",
  version: "v0.1",
  status: "placeholder",
  text: placeholderText(
    "ACCEPTABLE USE POLICY",
    "Use of the public sites, the client portal and the API: account conduct, rate limits and fair use per plan, and prohibited use, including reverse engineering of fyn-cite:v1, the EXFCT engines or the Registry corpus, scraping, and security testing without written consent. Enforcement is non-destructive under Schedule A section 4. Part of the Terms of Service.",
  ),
};

export const SUBPROCESSOR_REGISTER: LegalSchedule = {
  id: "subprocessor-register",
  title: "Sub-Processor Register",
  version: "v0.1",
  status: "placeholder",
  text: placeholderText(
    "SUB-PROCESSOR REGISTER",
    "Third parties that process client or personal data for the Services, with purpose, data categories and location: Cloudflare (hosting, D1, R2 vault storage), Stripe (payments, invoicing, Stripe Tax), Resend (transactional email) and Mercury (wire and ACH credit reconciliation); notice to clients before a new sub-processor processes their data. Companion to the Privacy Policy.",
  ),
};

export const PASS_THROUGH_SCHEDULE: LegalSchedule = {
  id: "pass-through-schedule",
  title: "Wholesale Sub-Vault Pass-Through Schedule",
  version: "v0.1",
  status: "placeholder",
  text: placeholderText(
    "WHOLESALE SUB-VAULT PASS-THROUGH SCHEDULE",
    "Minimum terms a wholesale or white-label partner must include in every agreement with its end clients: one R2 vault per end client provisioned from the partner portal, and flow-down of MSA 9.7, 9.12 and 9.13 to every Sub-Vault (Schedule A section 7). Read with the Channel and Reseller Partner Agreement.",
  ),
};
