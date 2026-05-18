"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { Footer } from "@/components/Footer";
import { GlobalSidebar } from "@/components/GlobalSidebar";
import { RtfctHeaderLockup } from "@/components/RtfctHeaderLockup";
import { CHECKOUT_LAST_STEP_KEY } from "@/lib/checkout-state";

function isAcquisitionFunnel(pathname: string): boolean {
  return pathname.startsWith("/checkout");
}

function isSterileSandboxPath(pathname: string): boolean {
  return pathname.startsWith("/risk-intelligence/");
}

function isPrintRoute(pathname: string): boolean {
  return pathname.startsWith("/print/");
}

function GlassHeader(props: { acquisition: boolean }): JSX.Element {
  return (
    <header className="sticky top-0 z-50 flex w-full h-auto shrink-0 items-start border-b border-slate-500/80 bg-[#0f1f2a]/85 pl-4 backdrop-blur-md md:fixed md:h-[75px] md:pl-8">
      <Link
        href={props.acquisition ? "/" : "/safe-harbor"}
        className="block shrink-0 self-start focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-gold"
        aria-label="RTFCT home"
      >
        <RtfctHeaderLockup className="h-auto w-32 object-contain md:h-14 md:w-auto" />
      </Link>
    </header>
  );
}

function GlassRightFrame(): JSX.Element {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed right-0 z-40 hidden w-[38px] border-l border-slate-500/80 bg-[#0f1f2a]/85 backdrop-blur-md md:block"
      style={{
        top: "75px",
        bottom: "83px",
      }}
    />
  );
}

export function SiteShell(props: { children: ReactNode }): JSX.Element {
  const pathname = usePathname();
  const sterile = isSterileSandboxPath(pathname);
  const printRoute = isPrintRoute(pathname);
  const acquisition = isAcquisitionFunnel(pathname);

  useEffect(() => {
    if (sterile || printRoute) return;
    if (acquisition) {
      localStorage.setItem(CHECKOUT_LAST_STEP_KEY, pathname);
    }
  }, [sterile, printRoute, acquisition, pathname]);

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
      <GlassHeader acquisition={acquisition} />
      <GlassRightFrame />
      <div className="flex w-full flex-1 flex-col md:flex-row">
        {!acquisition ? <GlobalSidebar /> : null}
        <main
          className={`relative z-10 w-full min-w-0 flex-1 px-4 py-6 md:px-8 md:py-8 ${!acquisition ? "md:ml-64 md:pr-[38px]" : "md:pr-[38px]"} md:pt-[108px] md:pb-[120px]`}
        >
          {props.children}
        </main>
      </div>
      <Footer />
    </div>
  );
}
