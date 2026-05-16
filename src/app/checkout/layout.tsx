import type { ReactNode } from "react";
import { AcquisitionFunnelBreadcrumb } from "@/components/AcquisitionFunnelBreadcrumb";

export default function CheckoutLayout(props: { children: ReactNode }): JSX.Element {
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <AcquisitionFunnelBreadcrumb />
      {props.children}
    </div>
  );
}
