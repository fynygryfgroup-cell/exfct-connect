"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { ConnectFrame } from "@/components/ConnectFrame";
import { FRAME } from "@/lib/frame";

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

export function SiteShell(props: { exitHref: string; open: boolean; children: ReactNode }): JSX.Element {
  const pathname = usePathname();

  if (isPortalRoute(pathname)) return <>{props.children}</>;

  if (isSterileSandboxPath(pathname)) {
    return (
      <div className="flex min-h-screen w-full flex-col overflow-x-hidden bg-[#fcfcfc] text-neutral-950 antialiased">
        <main className="relative z-10 mx-auto w-full max-w-3xl flex-1 px-6 py-14">{props.children}</main>
      </div>
    );
  }

  if (isPrintRoute(pathname)) {
    return (
      <div className="flex min-h-screen w-full flex-col overflow-x-hidden bg-zinc-200 text-black antialiased print:bg-white">
        <main className="relative z-10 mx-auto w-full max-w-none flex-1 px-4 py-8 print:m-0 print:p-0">{props.children}</main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen w-full flex-col overflow-x-hidden bg-[#050505] text-white">
      <ConnectFrame exitHref={props.exitHref} open={props.open} />
      <main className="cf-body relative z-10 w-full min-w-0 flex-1 px-4 pt-6 md:px-8 md:pt-8">{props.children}</main>
      <style
        dangerouslySetInnerHTML={{
          __html: `.cf-body{margin-top:${FRAME.top + FRAME.subBar}px;padding-bottom:${FRAME.bottomMobile + FRAME.subBar + 24}px;}
@media (min-width:${FRAME.desktopMin}px){.cf-body{margin-left:${FRAME.left}px;margin-right:${FRAME.right}px;width:auto;padding-left:32px;padding-right:32px;padding-bottom:${FRAME.bottom + FRAME.subBar + 32}px;}}`,
        }}
      />
    </div>
  );
}
