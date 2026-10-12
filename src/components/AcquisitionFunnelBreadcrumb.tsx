"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  CHECKOUT_FUNNEL_STEPS,
  checkoutParamsFromSearch,
  checkoutStepHref,
  pathnameToCheckoutStep,
} from "@/lib/checkout-state";

export function AcquisitionFunnelBreadcrumb(): JSX.Element | null {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const funnelParams = checkoutParamsFromSearch(searchParams);
  const activeStep = pathnameToCheckoutStep(pathname);
  const activeIdx = CHECKOUT_FUNNEL_STEPS.findIndex((s) => s.step === activeStep);
  if (pathname.startsWith("/checkout/signed")) return null;
  const sepClass = "mx-3 shrink-0 select-none text-white/25";

  return (
    <nav
      aria-label="Acquisition steps"
      className="flex h-full w-full items-center overflow-x-auto whitespace-nowrap px-4 scrollbar-none md:px-8"
    >
      <ul className="flex shrink-0 flex-nowrap items-center text-[9px] font-normal uppercase tracking-[0.12em] md:text-[10px]">
        {CHECKOUT_FUNNEL_STEPS.map((step, index) => {
          const active = step.step === activeStep;
          const completed = index < activeIdx;
          const href = checkoutStepHref(step.step, funnelParams);
          const canNavigate = completed;

          let itemClass =
            "shrink-0 whitespace-nowrap text-white/35 transition-colors";
          if (active) itemClass = "shrink-0 whitespace-nowrap font-medium text-accent-gold";
          else if (completed) {
            itemClass =
              "shrink-0 whitespace-nowrap text-white/70 underline-offset-4 hover:text-accent-gold hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-gold";
          }

          return (
            <li key={step.step} className="flex shrink-0 items-center" aria-current={active ? "step" : undefined}>
              {index > 0 ?
                <span className={sepClass} aria-hidden>
                  /
                </span>
              : null}
              {canNavigate ?
                <Link href={href} className={itemClass}>
                  {step.title}
                </Link>
              : <span className={itemClass}>{step.title}</span>}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
