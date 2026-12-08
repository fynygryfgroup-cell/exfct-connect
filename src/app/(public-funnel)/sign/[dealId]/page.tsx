import { headers } from "next/headers";
import { SignSession } from "@/components/funnel/SignSession";
import { storefrontForHost } from "@/lib/storefront";

export const runtime = "edge";

export function generateMetadata(): { title: string } {
  return { title: `Sign — ${storefrontForHost(headers().get("host")).brandName} Connect` };
}

export default function SignPage(props: { params: { dealId: string } }): JSX.Element {
  return (
    <div className="w-full py-8">
      <h1 className="text-3xl font-medium uppercase tracking-institutional">Sign</h1>
      <div className="mt-6">
        <SignSession dealId={props.params.dealId} />
      </div>
    </div>
  );
}
