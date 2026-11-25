import { placeholderText, type LegalSchedule } from "@/lib/legal/schedules";

/** Forensic Rider. Operator must replace `text` with the reviewed binding text and set status "final". */
export const RIDER_FORENSIC: LegalSchedule = {
  id: "rider-forensic",
  title: "Forensic Rider",
  version: "v1.0-draft",
  status: "placeholder",
  text: placeholderText("ADD-ON RIDER - FORENSIC", "Forensic reconstruction and expert-support add-on."),
};
