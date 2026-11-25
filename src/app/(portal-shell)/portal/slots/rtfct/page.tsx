import { FirstRecordVerifier } from "@/components/portal/FirstRecordVerifier";
import { ScheduleEReportBuilder } from "@/components/portal/ScheduleEReportBuilder";

export const runtime = "edge";

/** RTFCT product slot: record status and Schedule E output. */
export default function RtfctSlotPage(): JSX.Element {
  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-2xl font-medium uppercase tracking-institutional">RTFCT</h1>
      <FirstRecordVerifier />
      <ScheduleEReportBuilder />
    </div>
  );
}
