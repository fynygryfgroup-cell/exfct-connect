import type { ReactNode } from "react";
import { PortalChrome } from "@/components/portal/PortalChrome";

export const metadata = { title: "Portal — EXFCT" };

export default function PortalShellLayout(props: { children: ReactNode }): JSX.Element {
  return <PortalChrome>{props.children}</PortalChrome>;
}
