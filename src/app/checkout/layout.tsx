import type { ReactNode } from "react";
import { Suspense } from "react";

function CheckoutPageSuspenseFallback(): JSX.Element {
  return (
    <div
      className="flex min-h-[12rem] flex-1 items-center justify-center text-xs uppercase tracking-[0.12em] text-bone/50"
      aria-hidden
    >
      Loading…
    </div>
  );
}

export default function CheckoutLayout(props: { children: ReactNode }): JSX.Element {
  return (
    <div className="flex w-full min-w-0 flex-col">
      <Suspense fallback={<CheckoutPageSuspenseFallback />}>{props.children}</Suspense>
    </div>
  );
}
