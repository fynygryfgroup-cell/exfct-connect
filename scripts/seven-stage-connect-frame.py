from pathlib import Path
import os

ROOT = Path(__file__).resolve().parent.parent
os.chdir(ROOT)

frame_path = ROOT / "src" / "components" / "ConnectFrame.tsx"

new_connect_frame = """"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useBrandChrome } from "@/components/BrandChromeProvider";
import { FRAME, HAIRLINE } from "@/lib/frame";

const STEPS = [
  "FOUNDATION",
  "CAPABILITIES",
  "CONFIRM",
  "MSA",
  "SIGN",
  "PAY",
  "ACCESS",
] as const;

const DEAL = "[0-9a-f-]{36}";

type Position = { step: number; back: string | null };

/** Where a path sits in the unified 7-stage funnel; step -1 is off-funnel. */
export function funnelPosition(pathname: string): Position {
  if (pathname === "/order" || pathname === "/start" || pathname === "/") {
    return { step: 2, back: null };
  }
  const msa = new RegExp(`^/legal/(${DEAL})$`).exec(pathname);
  if (msa) return { step: 3, back: "/order" };
  const sign = new RegExp(`^/sign/(${DEAL})$`).exec(pathname);
  if (sign) return { step: 4, back: `/legal/${sign[1]}` };
  const pay = new RegExp(`^/checkout/(${DEAL})$`).exec(pathname);
  if (pay) return { step: 5, back: `/legal/${pay[1]}` };
  if (pathname === "/access") return { step: 6, back: null };
  return { step: -1, back: null };
}

/** Connect Frame: unified 7-stage button bar matching exfct.com SubBar + BACK / EXIT actions. */
export function ConnectFrame(props: { exitHref: string; open: boolean }): JSX.Element {
  const brand = useBrandChrome();
  const pathname = usePathname();
  const router = useRouter();
  const [searchSuffix, setSearchSuffix] = useState("");

  const { step, back } = props.open ? funnelPosition(pathname) : { step: -1, back: null };

  useEffect(() => {
    if (window.top && window.top !== window.self) window.top.location.replace(window.location.href);
    if (window.location.search) {
      setSearchSuffix(window.location.search);
    }
  }, []);

  const siteBase = (props.exitHref || "https://exfct.com").replace(/\\/$/, "");
  const capabilitiesHref = `${siteBase}/plans/capabilities${searchSuffix}`;
  const effectiveBack = step === 2 ? capabilitiesHref : back;
  const showBack = props.open && (step === -1 || effectiveBack !== null);
  const notice = `©${new Date().getFullYear()}. ${brand.entity}. All Rights Reserved.`;

  const stageHrefs: Record<(typeof STEPS)[number], string | null> = {
    FOUNDATION: `${siteBase}/plans${searchSuffix}`,
    CAPABILITIES: capabilitiesHref,
    CONFIRM: `/order${searchSuffix}`,
    MSA: null,
    SIGN: null,
    PAY: null,
    ACCESS: null,
  };

  return (
    <>
      <header className="cf-topbar">
        <Link href={props.open ? "/order" : props.exitHref} aria-label={`${brand.name} Connect`} className="cf-topbar-mark">
          {brand.topMark ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={brand.topMark} alt={brand.name} className="cf-product-mark" />
          ) : (
            <span className="cf-product-name">{brand.name}</span>
          )}
        </Link>
      </header>
      <div aria-hidden className="cf-leftrail" />
      <div className="cf-rightrail">
        <span className="cf-ip-notice cf-ip-rail">{notice}</span>
      </div>
      <nav className="cf-subbar" aria-label={`${brand.name} Connect`}>
        {props.open ? (
          <ol className="cf-steps">
            {STEPS.map((label, i) => {
              const state = i === step ? "current" : i < step ? "done" : undefined;
              const href = stageHrefs[label];
              return (
                <li
                  key={label}
                  className="cf-step"
                  data-state={state}
                  aria-current={i === step ? "step" : undefined}
                >
                  {href ? (
                    <a href={href} className="cf-step-label cf-step-link">
                      {i < step ? "✓ " : ""}
                      {label}
                    </a>
                  ) : (
                    <span className="cf-step-label">
                      {i < step ? "✓ " : ""}
                      {label}
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
        ) : (
          <span />
        )}
        <div className="cf-actions">
          {showBack ? (
            effectiveBack ? (
              effectiveBack.startsWith("http") ? (
                <a href={effectiveBack} className="cf-action">BACK</a>
              ) : (
                <Link href={effectiveBack} className="cf-action">BACK</Link>
              )
            ) : (
              <button type="button" onClick={() => router.back()} className="cf-action">BACK</button>
            )
          ) : null}
          <a href={props.exitHref} className="cf-action">EXIT</a>
        </div>
      </nav>
      <div className="cf-subbar-bottom">
        <div id="cf-packet-slot" className="cf-packet-slot" />
        <span className="cf-ip-notice cf-ip-bar">{notice}</span>
      </div>
      <footer className="cf-bottombar">
        <a href={brand.bottomHref} aria-label={brand.entity} target="_blank" rel="noopener noreferrer" className="cf-sponsor">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={brand.bottomMark} alt={brand.entity} className="cf-sponsor-mark" />
        </a>
      </footer>
      <style dangerouslySetInnerHTML={{ __html: FRAME_CSS }} />
    </>
  );
}

const BAR = `background:rgb(var(--brand-ground));`;
const TYPE = `font-family:var(--font-montserrat),Montserrat,sans-serif;font-weight:400;text-transform:uppercase;`;

const FRAME_CSS = `
.cf-product-name{display:block;margin-top:24px;font-size:18px;letter-spacing:0.16em;color:rgb(var(--brand-text));${TYPE}}
.cf-topbar{position:fixed;top:0;left:0;right:0;height:${FRAME.top}px;z-index:120;display:flex;align-items:flex-start;padding:0 16px 0 12px;border-bottom:1px solid ${HAIRLINE};${BAR}}
.cf-topbar-mark{display:inline-flex;}
.cf-product-mark{height:0.65in;width:auto;max-width:60vw;object-fit:contain;display:block;}
.cf-leftrail,.cf-rightrail{display:none;}
.cf-subbar{position:fixed;top:${FRAME.top}px;left:0;right:0;height:${FRAME.subBar}px;z-index:115;display:flex;align-items:stretch;justify-content:space-between;border-bottom:1px solid ${HAIRLINE};${BAR}}
.cf-steps{display:flex;flex:1;align-items:stretch;margin:0;padding:0;list-style:none;overflow-x:auto;white-space:nowrap;scrollbar-width:none;}
.cf-step{flex:1;display:flex;align-items:stretch;justify-content:center;border-right:1px solid ${HAIRLINE};${TYPE}font-size:10px;letter-spacing:0.2em;color:rgb(var(--brand-text));transition:background-color 150ms ease,color 150ms ease;}
.cf-step-label{display:inline-flex;align-items:center;justify-content:center;width:100%;height:100%;padding:0 10px;}
.cf-step-link{color:inherit;text-decoration:none;cursor:pointer;}
.cf-step-link:hover,.cf-step-link:focus-visible{background:rgba(255,255,255,0.06);color:rgb(var(--brand-accent));outline:none;}
.cf-step[data-state=done]{color:rgb(var(--brand-text));}
.cf-step[data-state=current]{background:rgb(var(--brand-accent) / 0.14);color:rgb(var(--brand-accent));font-weight:500;}
.cf-step[data-state=current] .cf-step-label{box-shadow:inset 0 -2px 0 rgb(var(--brand-accent));}
.cf-actions{display:flex;align-items:stretch;}
.cf-action{display:flex;align-items:center;${TYPE}font-size:10px;letter-spacing:0.2em;color:rgb(var(--brand-text));background:transparent;border:0;border-left:1px solid ${HAIRLINE};padding:0 16px;cursor:pointer;text-decoration:none;transition:background-color 150ms ease,color 150ms ease;}
.cf-action:hover,.cf-action:focus-visible{background:rgba(255,255,255,0.06);color:rgb(var(--brand-accent));outline:none;}
.cf-subbar-bottom{position:fixed;bottom:${FRAME.bottomMobile}px;left:0;right:0;height:${FRAME.subBar}px;z-index:115;display:flex;align-items:center;border-top:1px solid ${HAIRLINE};${BAR}}
.cf-packet-slot{display:flex;align-items:center;gap:4px;min-width:0;overflow-x:auto;scrollbar-width:none;padding:0 10px;}
.cf-packet-label{${TYPE}font-size:10px;letter-spacing:0.12em;color:rgb(var(--brand-text) / 0.6);white-space:nowrap;padding:0 6px;}
.cf-packet-doc{${TYPE}font-size:11px;letter-spacing:0.08em;color:rgb(var(--brand-text) / 0.6);background:transparent;border:1px solid rgba(255,255,255,0.2);padding:3px 8px;cursor:pointer;white-space:nowrap;}
.cf-packet-doc[data-state=done]{color:rgb(var(--brand-text));}
.cf-packet-doc[data-state=current]{color:rgb(var(--brand-accent));border-color:rgb(var(--brand-accent));}
.cf-ip-notice{padding:0 10px;${TYPE}text-transform:none;font-size:9px;letter-spacing:0.08em;color:rgb(var(--brand-text) / 0.7);white-space:nowrap;}
.cf-ip-bar{margin-left:auto;}
.cf-packet-slot:not(:empty)~.cf-ip-bar{display:none;}
.cf-ip-rail{display:none;}
.cf-bottombar{position:fixed;bottom:0;left:0;right:0;height:${FRAME.bottomMobile}px;z-index:120;display:flex;align-items:flex-end;padding:0 12px;border-top:1px solid ${HAIRLINE};${BAR}}
.cf-sponsor{display:flex;}
.cf-sponsor-mark{height:43px;width:auto;max-width:50vw;object-fit:contain;display:block;}
@media (max-width:${FRAME.desktopMin - 1}px){
  .cf-product-mark{height:48px;}
  .cf-step-label{padding:0 6px;}
  .cf-step,.cf-action{font-size:9px;letter-spacing:0.12em;}
  .cf-action{padding:0 10px;}
}
@media (min-width:${FRAME.desktopMin}px){
  .cf-leftrail,.cf-rightrail{display:block;position:fixed;top:${FRAME.top}px;bottom:${FRAME.bottom}px;z-index:110;width:${FRAME.left}px;${BAR}}
  .cf-leftrail{left:0;border-right:1px solid ${HAIRLINE};}
  .cf-rightrail{right:0;border-left:1px solid ${HAIRLINE};}
  .cf-subbar{left:${FRAME.left}px;right:${FRAME.right}px;}
  .cf-subbar-bottom{bottom:${FRAME.bottom}px;left:${FRAME.left}px;right:${FRAME.right}px;}
  .cf-ip-notice{padding:0 16px;font-size:11px;}
  .cf-ip-bar{display:none;}
  .cf-ip-rail{display:block;position:absolute;bottom:16px;left:50%;padding:0;writing-mode:vertical-rl;transform:translateX(-50%) rotate(180deg);}
  .cf-packet-slot{padding:0 16px;}
  .cf-bottombar{height:${FRAME.bottom}px;}
  .cf-sponsor-mark{height:0.85in;max-width:60vw;}
}
`;
"""

frame_path.write_text(new_connect_frame)
print("[OK] Updated src/components/ConnectFrame.tsx with unified 7-stage button bar (FOUNDATION | CAPABILITIES | CONFIRM | MSA | SIGN | PAY | ACCESS)")