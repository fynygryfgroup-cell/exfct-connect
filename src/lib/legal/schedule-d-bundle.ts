import { placeholderText, type LegalSchedule } from "@/lib/legal/schedules";

/** Schedule D — Bundle Terms. Operator must replace `text` with the reviewed binding text and set status "final". */
export const SCHEDULE_D_BUNDLE: LegalSchedule = {
  id: "D",
  title: "Schedule D — Bundle Terms",
  version: "v1.0-draft",
  status: "placeholder",
  text: placeholderText("SERVICE SCHEDULE D - BUNDLE TERMS", "Annual commitments and multi-product bundles."),
};
