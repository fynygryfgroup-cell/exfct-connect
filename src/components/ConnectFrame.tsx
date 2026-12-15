"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useBrandChrome } from "@/components/BrandChromeProvider";
import { FRAME, HAIRLINE, GOLD, VOID } from "@/lib/frame";

/**
 * EXFCT Unified Frame Component
 * 
 * Implements the shared frame across all three EXFCT sites with identical geometry,
 * colors, and behavior per spec Section 5.
 * 
 * STATE A (Site Mode): Every page EXCEPT Foundation and Capabilities
 *   [MENU] .......................... [DECK] [EXECUTIVE] [PLANS]
 *   MENU flush left. Site trio flush right, same order, always visible.
 * 
 * STATE B (Funnel Mode): Foundation, Capabilities, and ALL connect pages
 *   [MENU] [FOUNDATION] [CAPABILITIES] [CONFIRM] [MSA] [SIGN] [PAY] [ACCESS] [DECK] [EXECUTIVE] [PLANS]
 *   MENU flush left. Funnel stages render immediately after MENU in the left zone.
 *   Site trio flush right, still visible, same order.
 * 
 * Active State Grammar (SPLIT - do not unify):
 *   a) FUNNEL STAGES: active stage is a WORD HIGHLIGHT IN GOLD - text turns Gold #C9A227.
 *      No pill, no background, no box, no underline.
 *   b) MENU AND SITE SECTIONS: active state is a PILL/BUTTON STATE CHANGE TO GOLD -
 *      pill fills Gold #C9A227 AND THE TYPE STAYS WHITE #FFFFFF.
 */

type FunnelStageKey = 
  | "foundation"
  | "capabilities"
  | "confirm"
  | "msa"
  | "sign"
  | "pay"
  | "access";

const FUNNEL_STAGES: Array<{ key: FunnelStageKey; label: string }> = [
  { key: "foundation", label: "FOUNDATION" },
  { key: "capabilities", label: "CAPABILITIES" },
  { key: "confirm", label: "CONFIRM" },
  { key: "msa", label: "MSA" },
  { key: "sign", label: "SIGN" },
  { key: "pay", label: "PAY" },
  { key: "access", label: "ACCESS" },
];

const SITE_SECTIONS = [
  { key: "deck", label: "DECK", href: "/" },
  { key: "executive", label: "EXECUTIVE", href: "/" },
  { key: "plans", label: "PLANS", href: "/plans" },
];

/**
 * Determine if we're in funnel mode based on pathname.
 * Funnel mode includes: /plans, /plans/capabilities, /order, /legal, /sign, /checkout, /access
 */
function isFunnelPath(pathname: string): boolean {
  const funnelPaths = [
    "/plans",
    "/plans/capabilities",
    "/order",
    "/legal",
    "/sign",
    "/checkout",
    "/access",
    "/start",
    "/",
  ];
  return funnelPaths.some(path => pathname === path || pathname.startsWith(`${path}/`));
}

/**
 * Get the active funnel stage based on pathname.
 */
function getActiveFunnelStage(pathname: string): FunnelStageKey | null {
  if (pathname === "/plans" || pathname.startsWith("/plans")) {
    if (pathname === "/plans/capabilities" || pathname.startsWith("/plans/capabilities")) {
      return "capabilities";
    }
    return "foundation";
  }
  if (pathname === "/order" || pathname.startsWith("/order")) return "confirm";
  if (pathname.startsWith("/legal/")) return "msa";
  if (pathname.startsWith("/sign/")) return "sign";
  if (pathname.startsWith("/checkout/")) return "pay";
  if (pathname === "/access" || pathname.startsWith("/access")) return "access";
  if (pathname === "/" || pathname === "/start") return "foundation";
  return null;
}

/**
 * Get the active site section based on pathname.
 */
function getActiveSiteSection(pathname: string): string | null {
  if (pathname === "/") return "deck";
  if (pathname.startsWith("/plans")) return "plans";
  return null;
}

/**
 * Get href for a funnel stage.
 */
function getFunnelStageHref(
  stage: FunnelStageKey,
  siteBase: string,
  searchSuffix: string
): string {
  switch (stage) {
    case "foundation":
      return `${siteBase}/plans${searchSuffix}`;
    case "capabilities":
      return `${siteBase}/plans/capabilities${searchSuffix}`;
    case "confirm":
      return `/order${searchSuffix}`;
    case "msa":
      return `/order${searchSuffix}`;
    case "sign":
      return `/order${searchSuffix}`;
    case "pay":
      return `/checkout${searchSuffix}`;
    case "access":
      return `/access${searchSuffix}`;
    default:
      return "/";
  }
}

interface ConnectFrameProps {
  exitHref?: string;
  open: boolean;
}

/**
 * ConnectFrame: Unified 7-stage frame component for all EXFCT sites.
 * Implements State A and State B with correct active treatments per spec.
 */
export function ConnectFrame(props: ConnectFrameProps): JSX.Element {
  const brand = useBrandChrome();
  const pathname = usePathname();
  const router = useRouter();
  const [searchSuffix, setSearchSuffix] = useState("");

  const isFunnel = isFunnelPath(pathname);
  const activeFunnelStage = getActiveFunnelStage(pathname);
  const activeSiteSection = getActiveSiteSection(pathname);

  const siteBase = (props.exitHref || "https://exfct.com").replace(/\/$/, "");

  useEffect(() => {
    if (window.top && window.top !== window.self) {
      window.top.location.replace(window.location.href);
    }
    if (window.location.search) {
      setSearchSuffix(window.location.search);
    }
  }, []);

  // Copyright notice per spec: verbatim "© 2026 FYNYGRYF GROUP, LLC. All Rights Reserved."
  const copyrightNotice = "© 2026 FYNYGRYF GROUP, LLC. All Rights Reserved.";

  return (
    <>
      {/* Header with EXFCT wordmark upper-left and sigil upper-right */}
      <header className="exfct-topbar">
        <Link href={props.open ? "/order" : props.exitHref} aria-label={`${brand.name} Connect`} className="exfct-topbar-mark">
          {brand.topMark ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={brand.topMark} alt={brand.name} className="exfct-product-mark" />
          ) : (
            <span className="exfct-product-name">{brand.name}</span>
          )}
        </Link>
        {/* EXFCT sigil upper-right - restored per spec */}
        {/* Using RAD04-RTCFT_web-client-public.svg as the EXFCT sigil */}
        <img src="/RAD04-RTCFT_web-client-public.svg" alt="" aria-hidden className="exfct-sigil" />
      </header>

      {/* Left and right rails */}
      <div aria-hidden className="exfct-leftrail" />
      <div className="exfct-rightrail">
        <span className="exfct-ip-notice exfct-ip-rail">{copyrightNotice}</span>
      </div>

      {/* Sub-menu bar - State A or State B */}
      <nav className="exfct-subbar" aria-label={`${brand.name} navigation`}>
        {/* Left zone: MENU + (funnel stages in State B) */}
        <div className="exfct-subbar-left">
          {/* MENU button - flush left */}
          <Link 
            href={props.exitHref || "https://exfct.com"}
            className={`exfct-menu-btn ${activeSiteSection === null ? 'exfct-menu-btn-active' : ''}`}
            aria-label="Menu"
          >
            MENU
          </Link>

          {/* Funnel stages - only in State B */}
          {isFunnel && props.open && (
            <div className="exfct-funnel-stages">
              {FUNNEL_STAGES.map((stage) => {
                const isActive = stage.key === activeFunnelStage;
                const href = getFunnelStageHref(stage.key, siteBase, searchSuffix);
                
                return (
                  <Link
                    key={stage.key}
                    href={href}
                    className={`exfct-funnel-stage ${isActive ? 'exfct-funnel-stage-active' : ''}`}
                    aria-current={isActive ? "step" : undefined}
                  >
                    {stage.label}
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        {/* Right zone: DECK, EXECUTIVE, PLANS - flush right */}
        <div className="exfct-subbar-right">
          {SITE_SECTIONS.map((section) => {
            const isActive = section.key === activeSiteSection;
            const href = section.key === "deck" || section.key === "executive" ? "/" : section.href;
            
            return (
              <Link
                key={section.key}
                href={href}
                className={`exfct-site-section ${isActive ? 'exfct-site-section-active' : ''}`}
                aria-current={isActive ? "page" : undefined}
              >
                {section.label}
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Bottom sub-bar with copyright */}
      <div className="exfct-subbar-bottom">
        <div id="exfct-packet-slot" className="exfct-packet-slot" />
        <span className="exfct-ip-notice exfct-ip-bar">{copyrightNotice}</span>
      </div>

      {/* Footer with CIVITAS GROUP wordmark */}
      <footer className="exfct-bottombar">
        <a href={brand.bottomHref} aria-label={brand.entity} target="_blank" rel="noopener noreferrer" className="exfct-sponsor">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={brand.bottomMark} alt={brand.entity} className="exfct-sponsor-mark" />
        </a>
      </footer>

      <style dangerouslySetInnerHTML={{ __html: FRAME_CSS }} />
    </>
  );
}

// Color constants from spec
const VOID_COLOR = "#050505";
const HAIRLINE_COLOR = "#1A1A1A";
const GOLD_COLOR = "#C9A227";
const WHITE_COLOR = "#FFFFFF";

const BAR = `background:${VOID_COLOR};`;
const TYPE = `font-family:var(--font-montserrat),Montserrat,sans-serif;font-weight:400;text-transform:uppercase;`;

const FRAME_CSS = `
/* Header */
.exfct-topbar{position:fixed;top:0;left:0;right:0;height:${FRAME.top}px;z-index:120;display:flex;align-items:flex-start;justify-content:space-between;padding:0 16px 0 12px;border-bottom:1px solid ${HAIRLINE_COLOR};${BAR}}
.exfct-topbar-mark{display:inline-flex;}
.exfct-product-mark{height:0.65in;width:auto;max-width:60vw;object-fit:contain;display:block;}
.exfct-product-name{display:block;margin-top:24px;font-size:18px;letter-spacing:0.16em;color:${WHITE_COLOR};${TYPE}}
.exfct-sigil{position:absolute;top:0;right:0;height:0.65in;width:auto;max-width:60vw;object-fit:contain;display:block;}

/* Rails */
.exfct-leftrail,.exfct-rightrail{display:none;}

/* Sub-bar */
.exfct-subbar{position:fixed;top:${FRAME.top}px;left:0;right:0;height:${FRAME.subBar}px;z-index:115;display:flex;align-items:stretch;justify-content:space-between;border-bottom:1px solid ${HAIRLINE_COLOR};background:${VOID_COLOR};}
.exfct-subbar-left{display:flex;align-items:stretch;}
.exfct-subbar-right{display:flex;align-items:stretch;}

/* MENU button - pill style, gold when active */
.exfct-menu-btn{display:flex;align-items:center;background:transparent;border:0;border-right:1px solid ${HAIRLINE_COLOR};cursor:pointer;${TYPE}font-size:9px;letter-spacing:0.12em;color:${WHITE_COLOR};padding:0 16px;text-decoration:none;transition:color 200ms ease-in-out,background-color 200ms ease-in-out;}
.exfct-menu-btn:hover,.exfct-menu-btn:focus-visible{color:${GOLD_COLOR};background:rgba(201,162,39,0.12);outline:none;}
.exfct-menu-btn-active{color:${WHITE_COLOR};background:${GOLD_COLOR};}

/* Funnel stages - word highlight in gold when active */
.exfct-funnel-stages{display:flex;align-items:stretch;}
.exfct-funnel-stage{flex:1;min-width:0;display:flex;align-items:center;justify-content:center;border-right:1px solid ${HAIRLINE_COLOR};${TYPE}font-size:10px;letter-spacing:0.2em;color:${WHITE_COLOR};padding:0 10px;text-decoration:none;transition:color 150ms ease;}
.exfct-funnel-stage:hover,.exfct-funnel-stage:focus-visible{background:rgba(255,255,255,0.06);color:${GOLD_COLOR};outline:none;}
.exfct-funnel-stage-active{color:${GOLD_COLOR};font-weight:500;}

/* Site sections - pill style, gold when active */
.exfct-site-section{display:flex;align-items:center;background:transparent;border:0;border-left:1px solid ${HAIRLINE_COLOR};cursor:pointer;${TYPE}font-size:9px;letter-spacing:0.12em;color:${WHITE_COLOR};padding:0 16px;text-decoration:none;transition:color 200ms ease-in-out,background-color 200ms ease-in-out;}
.exfct-site-section:hover,.exfct-site-section:focus-visible{color:${GOLD_COLOR};background:rgba(201,162,39,0.12);outline:none;}
.exfct-site-section-active{color:${WHITE_COLOR};background:${GOLD_COLOR};}

/* Sub-bar bottom */
.exfct-subbar-bottom{position:fixed;bottom:${FRAME.bottomMobile}px;left:0;right:0;height:${FRAME.subBar}px;z-index:115;display:flex;align-items:center;border-top:1px solid ${HAIRLINE_COLOR};${BAR}}
.exfct-packet-slot{display:flex;align-items:center;gap:4px;min-width:0;overflow-x:auto;scrollbar-width:none;padding:0 10px;}
.exfct-ip-notice{padding:0 10px;${TYPE}text-transform:none;font-size:9px;letter-spacing:0.08em;color:rgba(255,255,255,0.7);white-space:nowrap;}
.exfct-ip-bar{margin-left:auto;}
.exfct-packet-slot:not(:empty)~.exfct-ip-bar{display:none;}
.exfct-ip-rail{display:none;}

/* Bottom bar */
.exfct-bottombar{position:fixed;bottom:0;left:0;right:0;height:${FRAME.bottomMobile}px;z-index:120;display:flex;align-items:flex-end;padding:0 12px;border-top:1px solid ${HAIRLINE_COLOR};${BAR}}
.exfct-sponsor{display:flex;}
.exfct-sponsor-mark{height:43px;width:auto;max-width:50vw;object-fit:contain;display:block;}

/* Mobile layout */
@media (max-width:${FRAME.desktopMin - 1}px){
  .exfct-product-mark{height:48px;}
  .exfct-sigil{height:48px;}
  .exfct-funnel-stage,.exfct-site-section{font-size:9px;letter-spacing:0.12em;}
  .exfct-funnel-stage{padding:0 6px;}
  .exfct-site-section{padding:0 10px;}
}

/* Desktop layout */
@media (min-width:${FRAME.desktopMin}px){
  .exfct-leftrail,.exfct-rightrail{display:block;position:fixed;top:${FRAME.top}px;bottom:${FRAME.bottom}px;z-index:110;width:${FRAME.left}px;${BAR}}
  .exfct-leftrail{left:0;border-right:1px solid ${HAIRLINE_COLOR};}
  .exfct-rightrail{right:0;border-left:1px solid ${HAIRLINE_COLOR};}
  .exfct-subbar{left:${FRAME.left}px;right:${FRAME.right}px;}
  .exfct-subbar-bottom{bottom:${FRAME.bottom}px;left:${FRAME.left}px;right:${FRAME.right}px;}
  .exfct-ip-notice{padding:0 16px;font-size:11px;}
  .exfct-ip-bar{display:none;}
  .exfct-ip-rail{display:block;position:absolute;bottom:16px;left:50%;padding:0;writing-mode:vertical-rl;transform:translateX(-50%) rotate(180deg);}
  .exfct-packet-slot{padding:0 16px;}
  .exfct-bottombar{height:${FRAME.bottom}px;}
  .exfct-sponsor-mark{height:0.85in;max-width:60vw;}
}
`;
