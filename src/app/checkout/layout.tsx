import type { ReactNode } from "react";
import { Suspense } from "react";
import { AcquisitionFunnelBreadcrumb } from "@/components/AcquisitionFunnelBreadcrumb";

function CheckoutPageSuspenseFallback(): JSX.Element {
  return (
    <div
      className="flex min-h-[12rem] flex-1 items-center justify-center font-mono text-xs uppercase tracking-institutional text-bone/50"
      aria-hidden
    >
      Loading…
    </div>
  );
}

export default function CheckoutLayout(props: { children: ReactNode }): JSX.Element {
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <AcquisitionFunnelBreadcrumb />
      <Suspense fallback={<CheckoutPageSuspenseFallback />}>{props.children}</Suspense>
    </div>
  );
}
