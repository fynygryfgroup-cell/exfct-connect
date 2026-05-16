"use client";

import { usePathname } from "next/navigation";

const FUNNEL_PATH_PREFIXES = [
  { id: "select", path: "/checkout/select", title: "01 CONFIGURATION" },
  { id: "msa", path: "/checkout/msa", title: "02 LEGAL EXECUTION" },
  { id: "payment", path: "/checkout/payment", title: "03 FINANCIAL ROUTING" },
  { id: "init", path: "/checkout/init", title: "04 SUBSTRATE INITIALIZATION" },
] as const;

function activeStepIndex(pathname: string): number {
  const idx = FUNNEL_PATH_PREFIXES.findIndex((step) => pathname === step.path || pathname.startsWith(`${step.path}/`));
  return idx === -1 ? 0 : idx;
}

export function AcquisitionFunnelBreadcrumb(): JSX.Element {
  const pathname = usePathname();
  const activeIdx = activeStepIndex(pathname);
  const sepClass = "mr-3 shrink-0 select-none text-accent-slate/30";

  return (
    <nav
      aria-label="Acquisition steps"
      className="scrollbar-none shrink-0 overflow-x-auto overscroll-contain border-b border-accent-slate/40 bg-obsidian px-4 py-3 md:px-8"
    >
      <ul className="flex shrink-0 flex-nowrap items-center font-mono text-[0.6rem] uppercase tracking-institutional sm:text-[0.65rem] md:text-[0.7rem]">
        {FUNNEL_PATH_PREFIXES.map((step, index) => {
          const active = index === activeIdx;
          const completed = index < activeIdx;

          let spanClass =
            "shrink-0 whitespace-nowrap text-accent-slate/40 transition-colors";
          if (active) spanClass = "shrink-0 whitespace-nowrap font-medium text-accent-gold";
          else if (completed) spanClass = "shrink-0 whitespace-nowrap text-[#f9f6f0]/70";

          return (
            <li key={step.id} className="flex shrink-0 items-center" aria-current={active ? "step" : undefined}>
              {index > 0 ?
                <span className={sepClass} aria-hidden>
                  {" "}
                  ————{" "}
                </span>
              : null}
              <span className={spanClass}>{step.title}</span>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
