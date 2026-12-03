import { headers } from "next/headers";
import { LegalPacket } from "@/components/funnel/LegalPacket";
import { storefrontForHost } from "@/lib/storefront";

export const runtime = "edge";

export function generateMetadata(): { title: string } {
  return { title: `Review and sign — ${storefrontForHost(headers().get("host")).brandName} Connect` };
}

export default function LegalPacketPage(props: { params: { dealId: string } }): JSX.Element {
  const { brandName } = storefrontForHost(headers().get("host"));
  return (
    <div className="mx-auto w-full max-w-6xl py-8">
      <p className="text-xs uppercase tracking-institutional text-bone/50">{brandName} Connect</p>
      <h1 className="mt-3 text-3xl font-medium uppercase tracking-institutional">Review and sign</h1>
      <div className="mt-10">
        <LegalPacket dealId={props.params.dealId} />
      </div>
    </div>
  );
}
