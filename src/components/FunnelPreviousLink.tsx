"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { type FunnelBackContext, funnelBackNavigation } from "@/lib/checkout-state";

export function FunnelPreviousLink(props: {
  tierSlug?: string | null;
  checkoutId?: string | null;
  className?: string;
}): JSX.Element | null {
  const pathname = usePathname();
  const ctx: FunnelBackContext = {
    tierSlug: props.tierSlug ?? null,
    checkoutId: props.checkoutId ?? null,
  };
  const nav = funnelBackNavigation(pathname, ctx);
  if (!nav) return null;

  const wrap = props.className ?? "mt-5 block text-center font-mono text-[0.65rem] uppercase tracking-institutional md:text-start";

  return (
    <div className={wrap}>
      <Link
        href={nav.href}
        className="text-bone/55 transition-colors hover:text-accent-gold focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-gold"
      >
        {nav.label}
      </Link>
    </div>
  );
}
