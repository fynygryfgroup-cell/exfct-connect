"use client";

import Image from "next/image";
import { RTFCT_PUBLIC_LOCKUP } from "@/lib/shell-chrome";

type Props = {
  variant?: "onDark" | "onLight";
  className?: string;
};

export function RtfctHeaderLockup(props: Props): JSX.Element {
  const variant = props.variant ?? "onDark";
  const onDark = variant === "onDark";
  const src = onDark ? RTFCT_PUBLIC_LOCKUP : "/RTFCT-wordmark-print.svg";
  const sub = "font-mono text-[#1A1A1A] [font-size:clamp(10.8px,calc(210px/16.75),13.2px)]";

  return (
    <div className={props.className ?? ""}>
      <Image
        src={src}
        alt="RTFCT — Cryptographic Records"
        width={620}
        height={197}
        className={onDark ? "h-14 w-auto object-contain" : "mb-0 h-auto w-full max-w-[210px] shrink-0"}
        priority
      />
      {onDark ? null : (
        <div className={`-mt-2 block w-full max-w-[210px] text-center uppercase tracking-[0.3em] ${sub}`}>
          CRYPTOGRAPHIC RECORDS
        </div>
      )}
    </div>
  );
}
