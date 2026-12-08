import { headers } from "next/headers";
import { OrderConfigurator } from "@/components/funnel/OrderConfigurator";
import { parseOrderPreset } from "@/lib/order-preset";
import { fetchPublicPlans } from "@/lib/public-plans";
import { storefrontForHost } from "@/lib/storefront";

export const runtime = "edge";

export function generateMetadata(): { title: string } {
  return { title: `Configure your order — ${storefrontForHost(headers().get("host")).brandName} Connect` };
}

export default async function OrderPage(props: {
  searchParams?: { plan?: string; addons?: string };
}): Promise<JSX.Element> {
  const { brandName } = storefrontForHost(headers().get("host"));
  const catalogue = await fetchPublicPlans();
  return (
    <div className="mx-auto w-full max-w-6xl py-8">
      <p className="text-xs uppercase tracking-institutional text-bone/50">{brandName} Connect</p>
      <h1 className="mt-3 text-3xl font-medium uppercase tracking-institutional">Configure your order</h1>
      <div className="mt-10">
        {catalogue ? (
          <OrderConfigurator
            catalogue={catalogue}
            preset={parseOrderPreset(props.searchParams?.plan, props.searchParams?.addons, catalogue)}
          />
        ) : (
          <p className="text-sm text-bone/70">Pricing is temporarily unavailable. Please try again shortly.</p>
        )}
      </div>
    </div>
  );
}
