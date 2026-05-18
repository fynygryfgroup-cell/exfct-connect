"use client";

import Link from "next/link";
import { HeaderBriefingShare } from "@/components/HeaderBriefingShare";
import { CHECKOUT_FUNNEL_START } from "@/lib/checkout-state";

const actionClass =
  "w-full border border-bone px-3 py-2 text-center font-mono text-[10px] uppercase tracking-institutional text-bone transition-colors hover:border-accent-gold hover:text-accent-gold focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-gold";

export function SidebarChromeActions(): JSX.Element {
  return (
    <div className="flex flex-col gap-3">
      <HeaderBriefingShare layout="sidebar" />
      <Link href={CHECKOUT_FUNNEL_START} className={`${actionClass} border-accent-gold text-accent-gold hover:bg-accent-gold hover:text-obsidian`}>
        Initialize Substrate
      </Link>
    </div>
  );
}
