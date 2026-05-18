"use client";

import Image from "next/image";
import Link from "next/link";
import { CIV_WORDMARK_WHITE } from "@/lib/shell-chrome";

export function Footer(): JSX.Element {
  return (
    <footer className="relative sticky bottom-0 z-50 w-full h-auto shrink-0 border-t border-slate-500/80 bg-[#0f1f2a]/85 py-4 backdrop-blur-md md:fixed md:h-[83px] md:py-0">
      <Link
        href="/safe-harbor"
        className="absolute bottom-0 left-4 flex shrink-0 items-end focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-gold md:left-8"
        aria-label="CIVITAS"
      >
        <Image
          src={CIV_WORDMARK_WHITE}
          alt="CIVITAS"
          width={1600}
          height={400}
          className="h-[62px] w-32 object-contain object-left md:w-auto"
        />
      </Link>
    </footer>
  );
}
