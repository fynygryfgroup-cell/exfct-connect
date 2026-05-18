"use client";

import Image from "next/image";
import { RFT_WORDMARK_WHITE } from "@/lib/shell-chrome";

type Props = {
  className?: string;
};

/** Pure RTFCT monolith — no subline. */
export function RtfctHeaderLockup(props: Props): JSX.Element {
  return (
    <Image
      src={RFT_WORDMARK_WHITE}
      alt="RTFCT"
      width={1312}
      height={303}
      className={props.className ?? "h-14 w-auto object-contain object-left"}
      priority
    />
  );
}
