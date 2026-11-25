import { placeholderText, type LegalSchedule } from "@/lib/legal/schedules";

/** Schedule B — Clearance. Operator must replace `text` with the reviewed binding text and set status "final". */
export const SCHEDULE_B_CLEARANCE: LegalSchedule = {
  id: "B",
  title: "Schedule B — Clearance",
  version: "v1.0-draft",
  status: "placeholder",
  text: placeholderText("SERVICE SCHEDULE B - CLEARANCE", "RTFCT Clearance (Interceptor): pre- and post-evaluation of AI traffic in AUDIT and ENFORCE modes."),
};
