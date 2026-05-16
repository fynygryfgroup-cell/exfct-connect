"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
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
            className="font-mono text-[0.65rem] uppercase tracking-institutional text-accent-gold"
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
            className="font-mono text-[0.65rem] uppercase tracking-institutional text-accent-gold"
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
  return (
    <aside className="scrollbar-none hidden h-full w-80 shrink-0 overflow-y-auto overscroll-contain border-r border-accent-slate bg-obsidian px-8 py-10 text-bone md:block">
      <NavigationList />
    </aside>
  );
}

export function MobileNavigation(): JSX.Element {
  return (
    <details className="group md:hidden">
      <summary className="cursor-pointer list-none border border-accent-slate px-3 py-2 font-mono text-xs uppercase tracking-wider text-bone transition-colors hover:border-accent-gold focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-gold">
        Menu
      </summary>
      <div className="scrollbar-none absolute left-0 top-[1.2in] max-h-[calc(100vh-2.45in)] w-full overflow-y-auto overscroll-contain border-y border-accent-slate bg-obsidian px-5 py-6">
        <MobileNavigationList />
      </div>
    </details>
  );
}
