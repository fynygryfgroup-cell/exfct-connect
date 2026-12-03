import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { storefrontForHost } from "@/lib/storefront";

export default function RootPage(): never {
  redirect(storefrontForHost(headers().get("host")).key === "regulation-registry" ? "/registry" : "/order");
}
