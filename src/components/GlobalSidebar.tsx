"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { SidebarChromeActions } from "@/components/SidebarChromeActions";
import { SidebarScrollHint } from "@/components/SidebarScrollHint";
import { navigationBuckets, pages } from "@/lib/site-map";
import type { PageDefinition } from "@/lib/site-map";

function getLinkClassName(isActive: boolean): string {
  const baseClassName =
    "block border-l py-2.5 pl-4 font-heading text-sm uppercase leading-5 tracking-wider text-bone transition-colors hover:border-accent-gold focus-visible:border-accent-gold focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-gold";

  if (isActive) {
    return `${baseClassName} border-l-2 border-accent-gold`;
  }

  return `${baseClassName} border-accent-slate/45`;
}

function NavigationLink(props: { item: PageDefinition; isActive: boolean }): JSX.Element {
  const linkRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    if (props.isActive) {
      linkRef.current?.scrollIntoView({ block: "nearest" });
    }
  }, [props.isActive]);

  return (
    <Link
      ref={linkRef}
      href={props.item.href}
      className={getLinkClassName(props.isActive)}
      aria-current={props.isActive ? "page" : undefined}
    >
      {props.item.label}
    </Link>
  );
}

function NavigationList(): JSX.Element {
  const pathname = usePathname();

  return (
    <nav aria-label="Primary navigation" className="space-y-7">
      {navigationBuckets.map((bucket) => (
        <section key={bucket.code} aria-labelledby={`nav-bucket-${bucket.code}`} className="space-y-3">
          <h2
            id={`nav-bucket-${bucket.code}`}
            className="text-xs font-semibold uppercase tracking-widest text-[#e6ce7e]"
          >
            Module {bucket.code}: {bucket.title}
          </h2>
          <ul className="space-y-1.5">
            {bucket.pageKeys.map((pageKey) => {
              const item = pages[pageKey];

              return (
                <li key={item.href}>
                  <NavigationLink item={item} isActive={pathname === item.href} />
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </nav>
  );
}

function MobileNavigationList(): JSX.Element {
  const pathname = usePathname();

  return (
    <nav aria-label="Mobile primary navigation" className="grid gap-6 sm:grid-cols-2">
      {navigationBuckets.map((bucket) => (
        <section key={bucket.code} aria-labelledby={`mobile-nav-bucket-${bucket.code}`} className="space-y-3">
          <h2
            id={`mobile-nav-bucket-${bucket.code}`}
            className="text-xs font-semibold uppercase tracking-widest text-[#e6ce7e]"
          >
            Module {bucket.code}: {bucket.title}
          </h2>
          <ul className="space-y-1.5">
            {bucket.pageKeys.map((pageKey) => {
              const item = pages[pageKey];

              return (
                <li key={item.href}>
                  <NavigationLink item={item} isActive={pathname === item.href} />
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </nav>
  );
}

export function GlobalSidebar(): JSX.Element {
  const navScrollRef = useRef<HTMLDivElement>(null);
  const [canScroll, setCanScroll] = useState(false);

  useEffect(() => {
    const el = navScrollRef.current;
    if (!el) return;

    function measure(): void {
      if (!el) return;
      setCanScroll(el.scrollHeight > el.clientHeight + 8);
    }

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <aside
      className="fixed left-0 z-40 hidden w-80 flex-col bg-[#0f1f2a]/85 backdrop-blur-md md:flex"
      style={{
        top: "var(--shell-header-h)",
        bottom: "var(--shell-footer-h)",
      }}
    >
      <div ref={navScrollRef} className="scrollbar-none min-h-0 flex-1 overflow-y-auto overscroll-contain px-8 py-8">
        <NavigationList />
      </div>
      {canScroll ? <SidebarScrollHint /> : null}
      <div className="shrink-0 px-8 pb-8 pt-2">
        <SidebarChromeActions />
      </div>
    </aside>
  );
}

export function MobileNavigation(): JSX.Element {
  return (
    <details className="group md:hidden">
      <summary className="cursor-pointer list-none border border-accent-slate px-3 py-2 font-mono text-[10px] uppercase tracking-institutional text-bone transition-colors hover:border-accent-gold focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-gold">
        Menu
      </summary>
      <div className="scrollbar-none fixed left-0 right-0 z-[45] overflow-y-auto overscroll-contain border-y border-slate-700/60 bg-[#0f1f2a]/95 px-8 py-6 backdrop-blur-md"
        style={{
          top: "var(--shell-header-h)",
          bottom: "var(--shell-footer-h)",
        }}
      >
        <MobileNavigationList />
        <div className="mt-8 border-t border-slate-700/40 pt-6">
          <SidebarChromeActions />
        </div>
      </div>
    </details>
  );
}
