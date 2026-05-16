"use client";

import Image from "next/image";

type Props = {
  /** Site chrome is #0f1f2a — use white wordmark. Print / light surfaces use RTFCT print SVG. */
  variant?: "onDark" | "onLight";
  className?: string;
};

export function RtfctHeaderLockup(props: Props): JSX.Element {
  const variant = props.variant ?? "onDark";
  const src = variant === "onDark" ? "/RFT-wordmark-white.svg" : "/RTFCT-wordmark-print.svg";
  /** Fixed column width scaled +20%; subline uses extreme tracking (no justification). */
  const sub =
    variant === "onDark"
      ? "font-mono text-bone/55 [font-size:clamp(10.8px,calc(210px/16.75),13.2px)]"
      : "font-mono text-[#1A1A1A] [font-size:clamp(10.8px,calc(210px/16.75),13.2px)]";

  return (
    <div className={`inline-flex w-[210px] max-w-[210px] flex-col items-stretch ${props.className ?? ""}`}>
      <Image
        src={src}
        alt="RTFCT"
        width={1312}
        height={303}
        className="mb-0 h-auto w-full shrink-0"
        priority
      />
      <div className={`-mt-2 block w-full text-center uppercase tracking-[0.3em] ${sub}`}>CRYPTOGRAPHIC RECORDS</div>
    </div>
  );
}
