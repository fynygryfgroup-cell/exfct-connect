import { OrderConfigurator } from "@/components/funnel/OrderConfigurator";
import { fetchPublicPlans } from "@/lib/public-plans";

export const runtime = "edge";

export const metadata = { title: "Configure your order — RTFCT Connect" };

export default async function OrderPage(): Promise<JSX.Element> {
  const catalogue = await fetchPublicPlans();
  return (
    <div className="mx-auto w-full max-w-6xl py-8">
      <p className="text-xs uppercase tracking-institutional text-bone/50">RTFCT Connect</p>
      <h1 className="mt-3 text-3xl font-medium uppercase tracking-institutional">Configure your order</h1>
      <div className="mt-10">
        {catalogue ? (
          <OrderConfigurator catalogue={catalogue} />
        ) : (
          <p className="text-sm text-bone/70">Pricing is temporarily unavailable. Please try again shortly.</p>
        )}
      </div>
    </div>
  );
}
