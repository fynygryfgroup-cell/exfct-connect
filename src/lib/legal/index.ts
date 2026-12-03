import { MNDA } from "@/lib/legal/mnda";
import { ACCEPTABLE_USE_POLICY, PASS_THROUGH_SCHEDULE, SUBPROCESSOR_REGISTER } from "@/lib/legal/public-policies";
import { RESELLER_AGREEMENT } from "@/lib/legal/reseller";
import { RIDER_DEDICATED_INFRA } from "@/lib/legal/rider-dedicated-infra";
import { RIDER_EXTENDED_RETENTION } from "@/lib/legal/rider-extended-retention";
import { RIDER_FORENSIC } from "@/lib/legal/rider-forensic";
import { SCHEDULE_A_RECORD } from "@/lib/legal/schedule-a-record";
import { SCHEDULE_B_CLEARANCE } from "@/lib/legal/schedule-b-clearance";
import { SCHEDULE_C_TRIBUNAL } from "@/lib/legal/schedule-c-tribunal";
import { SCHEDULE_D_BUNDLE } from "@/lib/legal/schedule-d-bundle";
import { SCHEDULE_E_OUTPUT_EXPORT } from "@/lib/legal/schedule-e-output-export";
import { SCHEDULE_F_EVIDENTIARY } from "@/lib/legal/schedule-f-evidentiary";
import type { LegalSchedule, ScheduleId } from "@/lib/legal/schedules";

export * from "@/lib/legal/schedules";

/** Packet order: A, B, C, D, E, F, riders, then the reseller agreement. Lettering is fixed. */
export const LEGAL_SCHEDULES: readonly LegalSchedule[] = [
  SCHEDULE_A_RECORD,
  SCHEDULE_B_CLEARANCE,
  SCHEDULE_C_TRIBUNAL,
  SCHEDULE_D_BUNDLE,
  SCHEDULE_E_OUTPUT_EXPORT,
  SCHEDULE_F_EVIDENTIARY,
  RIDER_FORENSIC,
  RIDER_DEDICATED_INFRA,
  RIDER_EXTENDED_RETENTION,
  RESELLER_AGREEMENT,
];

/** Outside the packet: the MNDA precedes any Order Form; the public policies stand on their own. */
export const STANDALONE_INSTRUMENTS: readonly LegalSchedule[] = [MNDA, ACCEPTABLE_USE_POLICY, SUBPROCESSOR_REGISTER, PASS_THROUGH_SCHEDULE];

export function instrumentById(id: string): LegalSchedule | null {
  return scheduleById(id) ?? STANDALONE_INSTRUMENTS.find((s) => s.id === id) ?? null;
}

export function scheduleById(id: string): LegalSchedule | null {
  return LEGAL_SCHEDULES.find((s) => s.id === id) ?? null;
}

export const STANDARD_RETENTION_DAYS = 1095;

export interface ScheduleSelectionInput {
  /** Plan includes Clearance (Interceptor). */
  interceptor: boolean;
  /** TRIBUNAL add-on chosen or included with the plan. */
  tribunal: boolean;
  /** Annual commitment or multi-product bundle. */
  annualOrBundle: boolean;
  forensic: boolean;
  dedicatedInfra: boolean;
  retentionDays: number;
  /** Sovereign White Label deal sold to a channel partner: attaches the reseller agreement. */
  reseller?: boolean;
}

/** Which schedules a deal's packet carries, in packet order. */
export function selectSchedules(input: ScheduleSelectionInput): ScheduleId[] {
  const wanted = new Set<ScheduleId>(["A", "E", "F"]);
  if (input.interceptor) wanted.add("B");
  if (input.tribunal) wanted.add("C");
  if (input.annualOrBundle) wanted.add("D");
  if (input.forensic) wanted.add("rider-forensic");
  if (input.dedicatedInfra) wanted.add("rider-dedicated-infra");
  if (input.retentionDays > STANDARD_RETENTION_DAYS) wanted.add("rider-extended-retention");
  if (input.reseller) wanted.add("reseller-agreement");
  return LEGAL_SCHEDULES.map((s) => s.id).filter((id) => wanted.has(id));
}

/** Schedules in `ids` whose binding text has not been supplied yet. */
export function placeholderSchedules(ids: readonly ScheduleId[]): ScheduleId[] {
  return ids.filter((id) => scheduleById(id)?.status !== "final");
}
