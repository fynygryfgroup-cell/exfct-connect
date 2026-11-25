import { placeholderText, type LegalSchedule } from "@/lib/legal/schedules";

/** Schedule A — Record. Operator must replace `text` with the reviewed binding text and set status "final". */
export const SCHEDULE_A_RECORD: LegalSchedule = {
  id: "A",
  title: "Schedule A — Record",
  version: "v1.0-draft",
  status: "placeholder",
  text: placeholderText("SERVICE SCHEDULE A - RECORD", "RTFCT Record: sealed records, the VLT vault and retention."),
};
