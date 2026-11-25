import { placeholderText, type LegalSchedule } from "@/lib/legal/schedules";

/** Schedule E — Output and Export. Operator must replace `text` with the reviewed binding text and set status "final". */
export const SCHEDULE_E_OUTPUT_EXPORT: LegalSchedule = {
  id: "E",
  title: "Schedule E — Output and Export",
  version: "v1.0-draft",
  status: "placeholder",
  text: placeholderText("SERVICE SCHEDULE E - OUTPUT AND EXPORT", "Reports, exports and porting of VLT records."),
};
