"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { Footer } from "@/components/Footer";
import { GlobalSidebar, MobileNavigation } from "@/components/GlobalSidebar";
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
    <header className="fixed top-0 left-0 right-0 z-50 flex h-[var(--shell-header-h)] items-center border-b border-slate-700/60 bg-[#0f1f2a]/85 pl-8 backdrop-blur-md">
      <Link
        href={props.acquisition ? "/" : "/paradigm/2026-avalanche"}
        className="block shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-gold"
        aria-label="RTFCT home"
      >
        <RtfctHeaderLockup variant="onDark" />
      </Link>
    </header>
  );
}

function GlassRightFrame(): JSX.Element {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed right-0 z-40 w-16 border-l border-slate-700/60 bg-[#0f1f2a]/85 backdrop-blur-md"
      style={{
        top: "var(--shell-header-h)",
        bottom: "var(--shell-footer-h)",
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
      <div className="min-h-screen bg-[#fcfcfc] text-neutral-950 antialiased">
        <main className="mx-auto max-w-3xl px-6 py-14">{props.children}</main>
      </div>
    );
  }

  if (printRoute) {
    return (
      <div className="min-h-screen bg-zinc-200 text-black antialiased print:bg-white">
        <main className="mx-auto max-w-none px-4 py-8 print:p-0 print:m-0">{props.children}</main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-obsidian text-bone">
      <GlassHeader acquisition={acquisition} />
      <GlassRightFrame />
      {!acquisition ?
        <>
          <GlobalSidebar />
          <div
            className="fixed left-8 z-40 md:hidden"
            style={{ bottom: "calc(var(--shell-footer-h) + 0.75rem)" }}
          >
            <MobileNavigation />
          </div>
        </>
      : null}
      <main
        className={`scrollbar-none min-h-screen overflow-y-auto overscroll-contain bg-obsidian pt-[var(--shell-header-h)] pb-[var(--shell-footer-h)] pr-16 ${!acquisition ? "md:pl-80" : "pl-0"}`}
      >
        {props.children}
      </main>
      <Footer />
    </div>
  );
}
