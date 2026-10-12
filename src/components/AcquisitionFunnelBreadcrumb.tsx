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
  const sepClass = "mr-3 shrink-0 select-none text-accent-slate/30";

  return (
    <nav
      aria-label="Acquisition steps"
      className="w-full shrink-0 overflow-x-auto whitespace-nowrap border-b border-slate-700/50 bg-obsidian py-3 pl-4 pr-4 scrollbar-none md:pl-8 md:pr-8"
    >
      <ul className="flex shrink-0 flex-nowrap items-center font-mono text-[0.6rem] uppercase tracking-institutional sm:text-[0.65rem] md:text-[0.7rem]">
        {CHECKOUT_FUNNEL_STEPS.map((step, index) => {
          const active = step.step === activeStep;
          const completed = index < activeIdx;
          const href = checkoutStepHref(step.step, funnelParams);
          const canNavigate = completed;

          let itemClass =
            "shrink-0 whitespace-nowrap text-accent-slate/40 transition-colors";
          if (active) itemClass = "shrink-0 whitespace-nowrap font-medium text-accent-gold";
          else if (completed) {
            itemClass =
              "shrink-0 whitespace-nowrap text-[#f9f6f0]/70 underline-offset-4 hover:text-accent-gold hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-gold";
          }

          return (
            <li key={step.step} className="flex shrink-0 items-center" aria-current={active ? "step" : undefined}>
              {index > 0 ?
                <span className={sepClass} aria-hidden>
                  {" "}
                  ————{" "}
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
