"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { BuildInterstitial } from "@/components/funnel/BuildInterstitial";
import { PacketBar } from "@/components/funnel/PacketBar";
import { isSigned, usePacketDocuments, useReviewed } from "@/components/funnel/packet";
import { useDeal } from "@/components/funnel/useDeal";

/** SIGN: the signing session full width. Once the signature lands the whole page moves on to PAY. */
export function SignSession(props: { dealId: string }): JSX.Element {
  const router = useRouter();
  const { deal, error } = useDeal(props.dealId, 4000);
  const { documents } = usePacketDocuments(props.dealId);
  const { reviewed, ready } = useReviewed(props.dealId);
  const [received, setReceived] = useState(false);
  const signUrl = deal?.signUrl ?? null;

  useEffect(() => {
    if (deal && isSigned(deal.state)) router.replace(`/checkout/${props.dealId}`);
  }, [deal, props.dealId, router]);

  useEffect(() => {
    if (!signUrl) return;
    const origin = new URL(signUrl).origin;
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== origin || !isSignedMessage(event.data)) return;
      setReceived(true);
      router.replace(`/checkout/${props.dealId}`);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [signUrl, props.dealId, router]);

  if (error) return <p className="text-sm text-bone/70">This agreement link is not valid ({error}).</p>;
  if (!deal || !documents || !ready) return <p className="text-xs uppercase tracking-institutional text-bone/50">Loading signing session…</p>;

  const remaining = documents.filter((d) => !reviewed.has(d.id));
  const bar = (
    <PacketBar>
      <span className="cf-packet-label">
        Packet · {documents.length - remaining.length} of {documents.length} reviewed · one signature
      </span>
    </PacketBar>
  );

  if (remaining.length > 0) {
    return (
      <div className="mx-auto max-w-2xl border border-bone/20 p-8">
        {bar}
        <h2 className="text-xl font-medium uppercase tracking-institutional">Review comes first</h2>
        <p className="mt-3 text-sm leading-relaxed text-bone/70">
          {remaining.length} of {documents.length} documents still need your review: {remaining.map((d) => d.title).join(", ")}.
        </p>
        <Link href={`/legal/${deal.dealId}`} className="mt-6 inline-block border border-accent-gold px-6 py-3 text-xs uppercase tracking-institutional hover:bg-accent-gold hover:text-obsidian">
          Back to review
        </Link>
      </div>
    );
  }

  if (received || isSigned(deal.state)) {
    return (
      <div role="status" className="py-16 text-center">
        {bar}
        <p className="text-xs uppercase tracking-institutional text-accent-gold">Signature received</p>
        <p className="mt-3 text-sm text-bone/70">Opening payment…</p>
      </div>
    );
  }

  return (
    <div>
      {bar}
      <ol className="mb-5 grid gap-px bg-bone/20 text-xs uppercase tracking-institutional sm:grid-cols-3">
        <li className="bg-obsidian p-4 text-bone/80"><span className="text-accent-gold">1 </span>Scroll to the signature box on the last page</li>
        <li className="bg-obsidian p-4 text-bone/80"><span className="text-accent-gold">2 </span>Click Sign the document and draw your signature</li>
        <li className="bg-obsidian p-4 text-bone/80"><span className="text-accent-gold">3 </span>This page moves on to PAY by itself</li>
      </ol>
      {signUrl ? (
        <iframe title="Sign agreement" src={signUrl} className="h-[calc(100vh-300px)] min-h-[640px] w-full border-0 bg-bone" />
      ) : (
        <BuildInterstitial contact="sales@exfct.com" />
      )}
    </div>
  );
}

/** LibreSign's EXFCT theme posts `exfct-signed`; Documenso's embed posts `document-completed`. */
function isSignedMessage(data: unknown): boolean {
  const message = data as { type?: unknown; action?: unknown } | null;
  return message?.type === "exfct-signed" || message?.action === "document-completed";
}
