import { ActionQueue } from "@/components/portal/ActionQueue";
import { FirstRecordVerifier } from "@/components/portal/FirstRecordVerifier";

export const runtime = "edge";

export default function PortalHome(): JSX.Element {
  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-2xl font-medium uppercase tracking-institutional">Queue</h1>
      <div className="grid gap-6 xl:grid-cols-[2fr_1fr]">
        <ActionQueue />
        <FirstRecordVerifier />
      </div>
    </div>
  );
}
