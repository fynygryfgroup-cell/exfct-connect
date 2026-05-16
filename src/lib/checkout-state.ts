export const CHECKOUT_LAST_STEP_KEY = "rtfct.connect.lastStep";

export const CHECKOUT_DEFAULT_PATH = "/checkout/select";

export function isCheckoutStepPath(pathname: string): boolean {
  return pathname.startsWith("/checkout");
}

export function normalizeCheckoutResumePath(value: string | null): string {
  if (!value) return CHECKOUT_DEFAULT_PATH;
  const PREFIX = "/connect/initialize";
  if (value === PREFIX || value.startsWith(`${PREFIX}?`) || value.startsWith(`${PREFIX}/`)) {
    const tail = value.slice(PREFIX.length);
    return `/checkout/init${tail}`;
  }
  if (value.startsWith("/checkout")) return value;
  return CHECKOUT_DEFAULT_PATH;
}

export type FunnelBackContext = {
  tierSlug?: string | null;
  checkoutId?: string | null;
};

/** Back-navigation target for RTFCT Connect funnel steps (tier / checkout preserved when known). */
export function funnelBackNavigation(
  pathname: string,
  ctx: FunnelBackContext,
): { href: string; label: string } | null {
  if (!pathname.startsWith("/checkout")) return null;

  if (pathname === "/checkout/select" || pathname.startsWith("/checkout/select/")) {
    return { href: "/", label: "← Platform overview" };
  }

  const tierQs = ctx.tierSlug?.trim() ? `tier=${encodeURIComponent(ctx.tierSlug.trim())}` : "";
  const selectHref = tierQs ? `/checkout/select?${tierQs}` : "/checkout/select";
  const msaHref = tierQs ? `/checkout/msa?${tierQs}` : "/checkout/msa";

  if (pathname === "/checkout/msa" || pathname.startsWith("/checkout/msa/")) {
    return { href: selectHref, label: "← Previous" };
  }

  if (pathname === "/checkout/payment" || pathname.startsWith("/checkout/payment/")) {
    return { href: msaHref, label: "← Previous" };
  }

  if (pathname === "/checkout/init" || pathname.startsWith("/checkout/init/")) {
    const cid = typeof ctx.checkoutId === "string" ? ctx.checkoutId.trim() : "";
    if (cid && ctx.tierSlug?.trim()) {
      const qs = `checkout_id=${encodeURIComponent(cid)}&tier=${encodeURIComponent(ctx.tierSlug.trim())}`;
      return { href: `/checkout/payment?${qs}`, label: "← Previous" };
    }
    if (cid) {
      return { href: `/checkout/payment?checkout_id=${encodeURIComponent(cid)}`, label: "← Previous" };
    }
    const payQs = tierQs ? `?${tierQs}` : "";
    return { href: `/checkout/payment${payQs}`, label: "← Previous" };
  }

  return null;
}
