import { DualMeterGauge } from "@/components/portal/DualMeterGauge";

export const runtime = "edge";

export default function MetersPage(): JSX.Element {
  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-2xl font-medium uppercase tracking-institutional">Meters</h1>
      <p className="text-xs text-bone/50">Included quantities and overage follow Pricing Schedule Version 2026.2.</p>
      <DualMeterGauge />
    </div>
  );
}
