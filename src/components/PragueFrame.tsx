"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { FRAME, HAIRLINE } from "@/lib/frame";
import { CIV_WORDMARK_WHITE, RFT_WORDMARK_WHITE } from "@/lib/shell-chrome";

/** Fixed RTFCT chrome matching rtfct.net: top bar, rails, upper and lower sub bars, bottom bar. */
export function PragueFrame(props: { homeHref: string; subBar?: ReactNode }): JSX.Element {
  return (
    <>
      <header className="rft-topbar">
        <Link href={props.homeHref} aria-label="RTFCT home" className="rft-topbar-mark">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={RFT_WORDMARK_WHITE} alt="RTFCT" className="rft-rtfct-svg" />
        </Link>
      </header>
      <div aria-hidden className="rft-leftrail" />
      <div aria-hidden className="rft-rightrail" />
      <div className="rft-subbar">{props.subBar}</div>
      <footer className="rft-bottombar">
        <div className="rft-bottombar-left">
          <a href="https://civitasllc.com" aria-label="CIVITAS" target="_blank" rel="noopener noreferrer">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={CIV_WORDMARK_WHITE} alt="CIVITAS" className="rft-civitas-svg" />
          </a>
        </div>
      </footer>
      <div className="rft-subbar-bottom">
        <span className="rft-subbar-bottom-copy">©2026. FYNYGRYF GROUP LLC. All Rights Reserved.</span>
      </div>
      <style dangerouslySetInnerHTML={{ __html: FRAME_CSS }} />
    </>
  );
}

const FRAME_CSS = `
.rft-topbar{position:fixed;top:0;left:0;right:0;height:${FRAME.top}px;z-index:120;display:flex;align-items:center;justify-content:flex-start;padding:0 16px 0 12px;border-bottom:1px solid ${HAIRLINE};background:#050505;}
.rft-topbar-mark{display:inline-flex;align-items:center;align-self:flex-start;}
.rft-rtfct-svg{height:0.65in;width:auto;display:block;}
.rft-bottombar{position:fixed;bottom:0;left:0;right:0;height:${FRAME.bottom}px;z-index:120;display:flex;align-items:center;justify-content:space-between;padding:0 20px 0 12px;border-top:1px solid ${HAIRLINE};background:#050505;}
.rft-bottombar-left{display:flex;align-items:flex-end;}
.rft-civitas-svg{height:0.85in;max-height:100%;width:auto;max-width:60vw;object-fit:contain;display:block;}
.rft-leftrail,.rft-rightrail{display:none;}
.rft-subbar-bottom{position:fixed;bottom:${FRAME.bottomMobile}px;left:0;right:0;height:${FRAME.subBar}px;z-index:115;display:flex;align-items:stretch;border-top:1px solid ${HAIRLINE};background:#050505;}
.rft-subbar-bottom-copy{display:flex;align-items:center;padding:0 16px;font-size:9px;font-weight:400;letter-spacing:0.08em;color:rgba(255,255,255,0.5);white-space:nowrap;}
.rft-subbar{position:fixed;top:${FRAME.top}px;left:0;right:0;height:${FRAME.subBar}px;z-index:115;display:flex;align-items:stretch;border-bottom:1px solid ${HAIRLINE};background:#050505;}
@media (min-width:${FRAME.desktopMin}px){
  .rft-leftrail{display:block;position:fixed;top:${FRAME.top}px;bottom:${FRAME.bottom}px;left:0;width:${FRAME.left}px;z-index:110;border-right:1px solid ${HAIRLINE};background:#050505;}
  .rft-rightrail{display:block;position:fixed;top:${FRAME.top}px;bottom:${FRAME.bottom}px;right:0;width:${FRAME.right}px;z-index:110;border-left:1px solid ${HAIRLINE};background:#050505;}
  .rft-subbar{left:${FRAME.left}px;right:${FRAME.right}px;}
  .rft-subbar-bottom{bottom:${FRAME.bottom}px;left:${FRAME.left}px;right:${FRAME.right}px;}
}
@media (max-width:${FRAME.desktopMin - 1}px){
  .rft-bottombar{height:${FRAME.bottomMobile}px;padding-right:12px;}
  .rft-rtfct-svg{height:48px;}
  .rft-civitas-svg{max-width:50vw;}
    }
`;
