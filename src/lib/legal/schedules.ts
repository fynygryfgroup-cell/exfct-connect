/**
 * Legal schedules attached to the RTFCT signing packet after the MSA v2.6.
 *
 * Every schedule body below is a PLACEHOLDER. Binding text must be supplied by
 * the operator (legal review) and pasted into the schedule's own module, which
 * then sets `status: "final"`. Until then `assertSchedulesFinal` refuses to send
 * a packet for signature (see onboarding-initiate.ts).
 *
 * Schedules never carry rates: fees are fixed by name in the Pricing Schedule.
 */
export const PRICING_SCHEDULE_VERSION = "2026.2";
export const PRICING_SCHEDULE_NAME = `Pricing Schedule Version ${PRICING_SCHEDULE_VERSION}`;

export type ScheduleId =
  | "A"
  | "B"
  | "C"
  | "D"
  | "E"
  | "F"
  | "rider-forensic"
  | "rider-dedicated-infra"
  | "rider-extended-retention"
  | "reseller-agreement"
  | "mnda"
  | "acceptable-use"
  | "subprocessor-register"
  | "pass-through-schedule";

export interface LegalSchedule {
  id: ScheduleId;
  title: string;
  version: string;
  status: "placeholder" | "final";
  text: string;
}

/** Marked body used until the operator supplies the binding text. */
export function placeholderText(heading: string, scope: string): string {
  return [
    heading,
    "",
    "[PLACEHOLDER - OPERATOR-SUPPLIED LEGAL TEXT REQUIRED - NOT BINDING]",
    "",
    `Scope: ${scope}`,
    "",
    `Fees, quotas and rates for this schedule are set exclusively by the ${PRICING_SCHEDULE_NAME}`,
    "and the Order Form. This schedule states no rates of its own.",
    "",
    "[END PLACEHOLDER]",
  ].join("\n");
}
