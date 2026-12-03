import { headers } from "next/headers";
import type { ReactNode } from "react";
import { storefrontForHost } from "@/lib/storefront";

export const runtime = "edge";

export function generateMetadata(): { title: string } {
  return { title: `Your Clearance key — ${storefrontForHost(headers().get("host")).brandName} Connect` };
}

export default function AccessLayout(props: { children: ReactNode }): JSX.Element {
  return <>{props.children}</>;
}
