export const CHECKOUT_LAST_STEP_KEY = "rtfct.connect.lastStep";

export const CHECKOUT_FUNNEL_STEPS = [
  { step: 1, path: "/checkout/select", title: "01 CONFIGURATION" },
  { step: 2, path: "/checkout/msa", title: "02 LEGAL EXECUTION" },
  { step: 3, path: "/checkout/payment", title: "03 FINANCIAL ROUTING" },
  { step: 4, path: "/checkout/init", title: "04 SUBSTRATE INITIALIZATION" },
] as const;

export type CheckoutFunnelParams = {
  tier?: string | null;
  checkoutId?: string | null;
};

/** Absolute beginning of the RTFCT Connect acquisition funnel. */
export const CHECKOUT_FUNNEL_START = checkoutStepHref(1);

/** @deprecated Use CHECKOUT_FUNNEL_START for new funnel entry. */
export const CHECKOUT_DEFAULT_PATH = CHECKOUT_FUNNEL_START;

export function isCheckoutStepPath(pathname: string): boolean {
  return pathname.startsWith("/checkout");
}

export function pathnameToCheckoutStep(pathname: string): number {
  const idx = CHECKOUT_FUNNEL_STEPS.findIndex(
    (s) => pathname === s.path || pathname.startsWith(`${s.path}/`),
  );
  const match = idx === -1 ? undefined : CHECKOUT_FUNNEL_STEPS[idx];
  return match?.step ?? 1;
}

export function checkoutStepHref(step: number, params: CheckoutFunnelParams = {}): string {
  const def = CHECKOUT_FUNNEL_STEPS.find((s) => s.step === step) ?? CHECKOUT_FUNNEL_STEPS[0];
  const qs = new URLSearchParams();
  qs.set("step", String(def.step));
  const tier = params.tier?.trim();
  const checkoutId = params.checkoutId?.trim();
  if (tier) qs.set("tier", tier);
  if (checkoutId && def.step >= 3) qs.set("checkout_id", checkoutId);
  return `${def.path}?${qs.toString()}`;
}

export function checkoutParamsFromSearch(searchParams: URLSearchParams): CheckoutFunnelParams {
  return {
    tier: searchParams.get("tier"),
    checkoutId: searchParams.get("checkout_id"),
  };
}

export function normalizeCheckoutResumePath(value: string | null): string {
  if (!value) return CHECKOUT_FUNNEL_START;
  const PREFIX = "/connect/initialize";
  if (value === PREFIX || value.startsWith(`${PREFIX}?`) || value.startsWith(`${PREFIX}/`)) {
    const tail = value.slice(PREFIX.length);
    return `/checkout/init${tail}`;
  }
  if (value.startsWith("/checkout")) return value;
  return CHECKOUT_FUNNEL_START;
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

  const tier = ctx.tierSlug?.trim() || null;
  const checkoutId = ctx.checkoutId?.trim() || null;

  if (pathname === "/checkout/select" || pathname.startsWith("/checkout/select/")) {
    return { href: "/", label: "← Platform overview" };
  }

  if (pathname === "/checkout/msa" || pathname.startsWith("/checkout/msa/")) {
    return { href: checkoutStepHref(1, { tier }), label: "← Previous" };
  }

  if (pathname === "/checkout/payment" || pathname.startsWith("/checkout/payment/")) {
    return { href: checkoutStepHref(2, { tier }), label: "← Previous" };
  }

  if (pathname === "/checkout/init" || pathname.startsWith("/checkout/init/")) {
    return { href: checkoutStepHref(3, { tier, checkoutId }), label: "← Previous" };
  }

  return null;
}
