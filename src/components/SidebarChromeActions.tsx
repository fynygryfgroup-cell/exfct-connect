"use client";

import Link from "next/link";
import { HeaderBriefingShare } from "@/components/HeaderBriefingShare";
import { CHECKOUT_FUNNEL_START } from "@/lib/checkout-state";

const actionClass =
  "flex-1 border border-[#C9A227]/50 px-1 py-1.5 text-center text-[10px] uppercase tracking-widest text-[#C9A227] transition-colors hover:bg-[#C9A227]/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-gold";

export function SidebarChromeActions(): JSX.Element {
  return (
    <div className="flex w-full flex-row gap-2">
      <HeaderBriefingShare className={actionClass} />
      <Link href={CHECKOUT_FUNNEL_START} className={actionClass}>
        Initialize Substrate
      </Link>
    </div>
  );
}
