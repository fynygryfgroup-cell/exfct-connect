import { CheckoutPanel } from "@/components/funnel/CheckoutPanel";

export const runtime = "edge";

export const metadata = { title: "Payment — RTFCT Connect" };

export default function DealCheckoutPage(props: { params: { dealId: string } }): JSX.Element {
  return (
    <div className="mx-auto w-full max-w-4xl py-8">
      <p className="text-xs uppercase tracking-institutional text-bone/50">RTFCT Connect</p>
      <h1 className="mt-3 text-3xl font-medium uppercase tracking-institutional">Payment</h1>
      <div className="mt-10">
        <CheckoutPanel dealId={props.params.dealId} />
      </div>
    </div>
  );
}
