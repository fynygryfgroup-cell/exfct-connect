"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { LegalProvenanceDialog } from "@/components/LegalProvenanceDialog";
import { SidebarActionButtons } from "@/components/SidebarActionButtons";
import { SidebarScrollArrow } from "@/components/SidebarScrollArrows";
import { navigationBuckets, pages } from "@/lib/site-map";
import type { PageDefinition } from "@/lib/site-map";



function getLinkClassName(isActive: boolean): string {
  const baseClassName =
    "block border-l py-1 pl-3 font-heading text-sm uppercase leading-snug tracking-wider text-bone transition-colors hover:border-accent-gold focus-visible:border-accent-gold focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-gold";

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
    <nav aria-label="Primary navigation" className="space-y-8">
      {navigationBuckets.map((bucket) => (
        <section key={bucket.code} aria-labelledby={`nav-bucket-${bucket.code}`} className="space-y-1">
          <h2
            id={`nav-bucket-${bucket.code}`}
            className="text-xs font-semibold uppercase tracking-widest text-[#C9A227]"
          >
            Module {bucket.code}: {bucket.title}
          </h2>
          <ul className="space-y-0">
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

function SidebarLegalButton(): JSX.Element {
  return (
    <LegalProvenanceDialog
      trigger={<span>Legal & Provenance</span>}
    />
  );
}

export function GlobalSidebar(): JSX.Element {
  const navScrollRef = useRef<HTMLDivElement>(null);
  const [canScrollUp, setCanScrollUp] = useState(false);
  const [canScrollDown, setCanScrollDown] = useState(false);

  useEffect(() => {
    const el = navScrollRef.current;
    if (!el) return;

    function measure(): void {
      if (!el) return;
      const overflow = el.scrollHeight > el.clientHeight + 8;
      setCanScrollUp(overflow && el.scrollTop > 4);
      setCanScrollDown(overflow && el.scrollTop + el.clientHeight < el.scrollHeight - 4);
    }

    measure();
    el.addEventListener("scroll", measure, { passive: true });
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => {
      el.removeEventListener("scroll", measure);
      observer.disconnect();
    };
  }, []);

  function scrollNav(direction: "up" | "down"): void {
    const el = navScrollRef.current;
    if (!el) return;
    el.scrollBy({ top: direction === "up" ? -el.clientHeight * 0.6 : el.clientHeight * 0.6, behavior: "smooth" });
  }

  return (
    <aside className="w-full relative flex shrink-0 flex-col border-b border-r-0 border-white/15 bg-[#050505] md:w-64 md:fixed md:left-0 md:top-[132px] md:z-40 md:h-[calc(100vh-132px-100px)] lg:left-[54px] lg:h-[calc(100vh-132px-156px)] md:border-b-0 md:border-r pb-16">
      <div className="shrink-0">
        <SidebarActionButtons />
      </div>

      <div className="relative min-h-0 flex-1 md:min-h-0">
        {canScrollUp ?
          <SidebarScrollArrow direction="up" className="top-0" onClick={() => scrollNav("up")} />
        : null}
        <div
          ref={navScrollRef}
          className="scrollbar-none max-h-[50vh] overflow-y-auto overscroll-contain px-4 py-1 pr-8 pt-[18px] md:max-h-none md:h-full md:px-8 md:pr-10"
        >
          <NavigationList />
        </div>
        {canScrollDown ?
          <SidebarScrollArrow direction="down" className="bottom-0" onClick={() => scrollNav("down")} />
        : null}
      </div>

      <SidebarLegalButton />
    </aside>
  );
}
