import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { loadConnectBrand } from "@/lib/brand-theme";

export const runtime = "edge";

export async function generateMetadata(): Promise<{ title: string }> {
  const { name } = await loadConnectBrand(headers().get("host"));
  return { title: `${name} Connect` };
}

/** Shown (via middleware) on a brand's connect host until the brand has a live storefront. */
export default async function NotTakingOrdersPage(): Promise<JSX.Element> {
  const { name, storefront, salesUrl } = await loadConnectBrand(headers().get("host"));
  if (storefront) redirect("/order");
  return (
    <div className="mx-auto w-full max-w-3xl py-8">
      <p className="text-xs uppercase tracking-institutional text-bone/50">{name} Connect</p>
      <h1 className="mt-3 text-3xl font-medium uppercase tracking-institutional">Not taking orders yet</h1>
      <p className="mt-6 text-sm text-bone/70">{name} orders open here soon. Until then, contact us through the {name} site.</p>
      <a href={salesUrl} className="mt-8 inline-block text-xs uppercase tracking-institutional text-bone/70 underline">Back to {name}</a>
    </div>
  );
}
