import { placeholderText, type LegalSchedule } from "@/lib/legal/schedules";

/** Schedule F — Evidentiary Disclaimer. Operator must replace `text` with the reviewed binding text and set status "final". */
export const SCHEDULE_F_EVIDENTIARY: LegalSchedule = {
  id: "F",
  title: "Schedule F — Evidentiary Disclaimer",
  version: "v1.0-draft",
  status: "placeholder",
  text: placeholderText("SERVICE SCHEDULE F - EVIDENTIARY DISCLAIMER", "Evidentiary use of RTFCT records and the limits of what they establish."),
};
