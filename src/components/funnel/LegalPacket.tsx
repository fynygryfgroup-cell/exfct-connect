"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { PacketBar } from "@/components/funnel/PacketBar";
import { isSigned, usePacketDocuments, useReviewed } from "@/components/funnel/packet";
import { useDeal } from "@/components/funnel/useDeal";

/** Packet text is hard-wrapped for the PDF; rejoin prose lines so it reflows, keeping indented blocks and headings as they are. */
function paragraphs(text: string): { heading: boolean; lines: string[] }[] {
  return text
    .split(/\n\s*\n/)
    .map((block) => block.replace(/^\n+|\s+$/g, ""))
    .filter((block) => block && !/^-+$/.test(block))
    .map((block) => {
      const raw = block.split("\n");
      const heading = raw.length === 1 && raw[0]!.length < 80 && raw[0] === raw[0]!.toUpperCase() && /[A-Z]/.test(raw[0]!);
      const lines: string[] = [];
      for (const line of raw) {
        const prev = lines.length - 1;
        const standalone = (l: string) => /^\s/.test(l) || /^[A-Z][\w ()/-]{1,40}:\s/.test(l) || (l.length < 60 && l === l.toUpperCase() && /[A-Z]/.test(l));
        if (prev >= 0 && !standalone(line) && !standalone(lines[prev]!)) lines[prev] = `${lines[prev]} ${line.trim()}`;
        else lines.push(line);
      }
      return { heading, lines };
    });
}

const BUTTON = "inline-block border border-accent-gold px-6 py-3 text-xs uppercase tracking-institutional hover:bg-accent-gold hover:text-obsidian disabled:cursor-not-allowed disabled:border-bone/20 disabled:text-bone/40 disabled:hover:bg-transparent";

/** MSA: the packet one document at a time, full width, each confirmed before SIGN opens. */
export function LegalPacket(props: { dealId: string }): JSX.Element {
  const { deal, error } = useDeal(props.dealId, 15000);
  const { documents, error: docError } = usePacketDocuments(props.dealId);
  const { reviewed, ready, markReviewed } = useReviewed(props.dealId);
  const [index, setIndex] = useState<number | null>(null);
  const [reachedEnd, setReachedEnd] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (index !== null || !documents || !ready) return;
    const first = documents.findIndex((d) => !reviewed.has(d.id));
    setIndex(first === -1 ? 0 : first);
  }, [documents, ready, reviewed, index]);

  useEffect(() => {
    setReachedEnd(false);
    window.scrollTo({ top: 0 });
    const el = end.current;
    if (!el) return;
    const io = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && setReachedEnd(true));
    io.observe(el);
    return () => io.disconnect();
    // The article (and its end marker) only mounts once the deal has loaded too.
  }, [index, documents, deal !== null]);

  if (error || docError) return <p className="text-sm text-bone/70">This agreement link is not valid ({error ?? docError}).</p>;
  if (!deal || !documents || index === null) return <p className="text-xs uppercase tracking-institutional text-bone/50">Loading agreement…</p>;

  const doc = documents[index]!;
  const signed = isSigned(deal.state);
  const allReviewed = documents.every((d) => reviewed.has(d.id));
  const nextUnreviewed = documents.findIndex((d, i) => i > index && !reviewed.has(d.id));

  function confirm() {
    markReviewed(doc.id);
    const after = nextUnreviewed !== -1 ? nextUnreviewed : documents!.findIndex((d) => d.id !== doc.id && !reviewed.has(d.id));
    if (after !== -1) setIndex(after);
  }

  return (
    <div>
      <PacketBar>
        <span className="cf-packet-label">Packet</span>
        {documents.map((d, i) => (
          <button
            key={d.id}
            type="button"
            title={d.title}
            onClick={() => setIndex(i)}
            aria-current={i === index ? "step" : undefined}
            className="cf-packet-doc"
            data-state={i === index ? "current" : reviewed.has(d.id) ? "done" : undefined}
          >
            {reviewed.has(d.id) ? "✓ " : ""}
            {String(i + 1).padStart(2, "0")}
          </button>
        ))}
        <span className="cf-packet-label">
          {reviewed.size} of {documents.length} reviewed
        </span>
      </PacketBar>

      {signed ? (
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border border-accent-gold/60 p-5">
          <p className="text-sm text-bone/80">This agreement is signed. You can keep reading it here.</p>
          <Link href={`/checkout/${deal.dealId}`} className={BUTTON}>Continue to payment</Link>
        </div>
      ) : null}

      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-bone/20 pb-5">
        <div>
          <p className="text-xs uppercase tracking-institutional text-accent-gold">
            Document {index + 1} of {documents.length}
          </p>
          <h2 className="mt-2 text-2xl font-medium uppercase tracking-institutional">{doc.title}</h2>
        </div>
        <p className="max-w-sm text-xs leading-relaxed text-bone/60">
          {deal.company} — {deal.planName}. {documents.length} documents, one signature at the end.
        </p>
      </header>

      <article className="mx-auto mt-8 max-w-3xl bg-[#FDFDFE] px-6 py-10 text-[15px] leading-7 text-[#111] sm:px-12">
        <div className="space-y-4 break-words">
          {paragraphs(doc.text).map((p, i) =>
            p.heading ? (
              <h3 key={i} className="pt-2 text-xs font-semibold uppercase tracking-institutional text-black/70">{p.lines[0]}</h3>
            ) : (
              <p key={i} className="whitespace-pre-wrap">{p.lines.join("\n")}</p>
            ),
          )}
        </div>
        <div ref={end} className="mt-10 border-t border-black/15 pt-4 text-xs uppercase tracking-institutional text-black/50">
          End of {doc.title}
        </div>
      </article>

      <div className="mx-auto mt-8 flex max-w-3xl flex-wrap items-center justify-between gap-4">
        <div className="flex gap-4">
          <Link href={`/order`} className="border border-bone/30 px-6 py-3 text-xs uppercase tracking-institutional text-bone/70 hover:bg-bone/10">
            BACK
          </Link>
          <button type="button" className="text-xs uppercase tracking-institutional text-bone/60 hover:text-bone disabled:opacity-30" disabled={index === 0} onClick={() => setIndex(index - 1)}>
            ← Previous
          </button>
        </div>
        {allReviewed ? (
          signed ? null : (
            <Link href={`/sign/${deal.dealId}`} className={BUTTON}>All {documents.length} reviewed · Continue to sign</Link>
          )
        ) : reviewed.has(doc.id) ? (
          <span className="text-xs uppercase tracking-institutional text-bone/60">✓ Reviewed</span>
        ) : (
          <button type="button" className={BUTTON} disabled={!reachedEnd} onClick={confirm}>
            {reachedEnd ? "I've reviewed this document" : "Scroll to the end to confirm"}
          </button>
        )}
      </div>
    </div>
  );
}
