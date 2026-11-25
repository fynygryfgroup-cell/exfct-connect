"use client";

import { usePathname } from "next/navigation";
import { Suspense, useEffect, type ReactNode } from "react";
import { AcquisitionFunnelBreadcrumb } from "@/components/AcquisitionFunnelBreadcrumb";
import { GlobalSidebar } from "@/components/GlobalSidebar";
import { PragueFrame } from "@/components/PragueFrame";
import { CHECKOUT_LAST_STEP_KEY } from "@/lib/checkout-state";

function isAcquisitionFunnel(pathname: string): boolean {
  return pathname.startsWith("/checkout") || pathname.startsWith("/order") || /^\/legal\/[0-9a-f-]{36}$/.test(pathname);
}

function isSterileSandboxPath(pathname: string): boolean {
  return pathname.startsWith("/risk-intelligence/");
}

function isPrintRoute(pathname: string): boolean {
  return pathname.startsWith("/print/");
}

/** The client portal brings its own shell ((portal-shell)/layout.tsx). */
function isPortalRoute(pathname: string): boolean {
  return pathname === "/portal" || pathname.startsWith("/portal/");
}

export function SiteShell(props: { children: ReactNode }): JSX.Element {
  const pathname = usePathname();
  const sterile = isSterileSandboxPath(pathname);
  const printRoute = isPrintRoute(pathname);
  const acquisition = isAcquisitionFunnel(pathname);
  const portal = isPortalRoute(pathname);

  useEffect(() => {
    if (sterile || printRoute) return;
    if (acquisition) {
      localStorage.setItem(CHECKOUT_LAST_STEP_KEY, pathname);
    }
  }, [sterile, printRoute, acquisition, pathname]);

  if (portal) return <>{props.children}</>;

  if (sterile) {
    return (
      <div className="flex min-h-screen w-full flex-col overflow-x-hidden bg-[#fcfcfc] text-neutral-950 antialiased">
        <main className="relative z-10 mx-auto w-full max-w-3xl flex-1 px-6 py-14">{props.children}</main>
      </div>
    );
  }

  if (printRoute) {
    return (
      <div className="flex min-h-screen w-full flex-col overflow-x-hidden bg-zinc-200 text-black antialiased print:bg-white">
        <main className="relative z-10 mx-auto w-full max-w-none flex-1 px-4 py-8 print:m-0 print:p-0">{props.children}</main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen w-full flex-col overflow-x-hidden bg-obsidian text-bone">
      <PragueFrame
        homeHref={acquisition ? "https://rtfct.net" : "/safe-harbor"}
        subBar={
          acquisition ?
            <Suspense fallback={null}>
              <AcquisitionFunnelBreadcrumb />
            </Suspense>
          : null
        }
      />
      <div className="flex w-full flex-1 flex-col pt-[132px] md:flex-row">
        {!acquisition ? <GlobalSidebar /> : null}
        <main
          className={`relative z-10 w-full min-w-0 flex-1 px-4 pb-[132px] pt-6 md:px-8 md:pt-8 lg:pb-[188px] ${!acquisition ? "md:ml-64 lg:ml-[calc(16rem+54px)] lg:pr-[86px]" : "lg:px-[86px]"}`}
        >
          {props.children}
        </main>
      </div>
    </div>
  );
}
