import { placeholderText, type LegalSchedule } from "@/lib/legal/schedules";

/** Extended Retention Rider. Operator must replace `text` with the reviewed binding text and set status "final". */
export const RIDER_EXTENDED_RETENTION: LegalSchedule = {
  id: "rider-extended-retention",
  title: "Extended Retention Rider",
  version: "v1.0-draft",
  status: "placeholder",
  text: placeholderText("ADD-ON RIDER - EXTENDED RETENTION", "Retention periods longer than 1,095 days."),
};
