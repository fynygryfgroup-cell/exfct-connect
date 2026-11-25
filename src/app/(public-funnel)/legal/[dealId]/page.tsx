import { LegalPacket } from "@/components/funnel/LegalPacket";

export const runtime = "edge";

export const metadata = { title: "Review and sign — RTFCT Connect" };

export default function LegalPacketPage(props: { params: { dealId: string } }): JSX.Element {
  return (
    <div className="mx-auto w-full max-w-6xl py-8">
      <p className="text-xs uppercase tracking-institutional text-bone/50">RTFCT Connect</p>
      <h1 className="mt-3 text-3xl font-medium uppercase tracking-institutional">Review and sign</h1>
      <div className="mt-10">
        <LegalPacket dealId={props.params.dealId} />
      </div>
    </div>
  );
}
