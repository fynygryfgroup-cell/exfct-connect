import { placeholderText, type LegalSchedule } from "@/lib/legal/schedules";

/**
 * Mutual Non-Disclosure Agreement. Standalone instrument signed before any Order Form;
 * never part of the signing packet. Counsel-approved text replaces the placeholder.
 */
export const MNDA: LegalSchedule = {
  id: "mnda",
  title: "Mutual Non-Disclosure Agreement",
  version: "v0.1",
  status: "placeholder",
  text: placeholderText(
    "MUTUAL NON-DISCLOSURE AGREEMENT",
    "Mutual confidentiality between CIVITAS GROUP LLC, a Delaware limited liability company (sole member: FYNYGRYF GROUP LLC), and the counterparty while they evaluate a commercial relationship; definitions, exclusions, permitted use, term, return or destruction, and remedies. Any later engagement is governed by the Master Services Agreement Version 2.6.",
  ),
};
