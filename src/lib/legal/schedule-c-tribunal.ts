import { placeholderText, type LegalSchedule } from "@/lib/legal/schedules";

/** Schedule C — TRIBUNAL and Capability Rider. Operator must replace `text` with the reviewed binding text and set status "final". */
export const SCHEDULE_C_TRIBUNAL: LegalSchedule = {
  id: "C",
  title: "Schedule C — TRIBUNAL and Capability Rider",
  version: "v1.0-draft",
  status: "placeholder",
  text: placeholderText("SERVICE SCHEDULE C - TRIBUNAL AND CAPABILITY RIDER", "TRIBUNAL agent-action tracing and the capabilities an agent runtime is permitted to exercise."),
};
