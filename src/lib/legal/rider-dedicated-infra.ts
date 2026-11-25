import { placeholderText, type LegalSchedule } from "@/lib/legal/schedules";

/** Dedicated Infrastructure Rider. Operator must replace `text` with the reviewed binding text and set status "final". */
export const RIDER_DEDICATED_INFRA: LegalSchedule = {
  id: "rider-dedicated-infra",
  title: "Dedicated Infrastructure Rider",
  version: "v1.0-draft",
  status: "placeholder",
  text: placeholderText("ADD-ON RIDER - DEDICATED INFRASTRUCTURE", "Single-tenant dedicated substrate."),
};
