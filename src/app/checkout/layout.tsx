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

function FunnelBreadcrumbFallback(): JSX.Element {
  return (
    <nav
      aria-hidden
      className="shrink-0 border-b border-slate-700/50 bg-obsidian py-3 pl-8 pr-8 font-mono text-[0.65rem] uppercase tracking-institutional text-bone/30"
    >
      Acquisition steps
    </nav>
  );
}

export default function CheckoutLayout(props: { children: ReactNode }): JSX.Element {
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <Suspense fallback={<FunnelBreadcrumbFallback />}>
        <AcquisitionFunnelBreadcrumb />
      </Suspense>
      <Suspense fallback={<CheckoutPageSuspenseFallback />}>{props.children}</Suspense>
    </div>
  );
}
