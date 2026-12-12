"use client";

import React, { useEffect, useState } from "react";

export type FunnelStageKey =
  | "foundation"
  | "capabilities"
  | "confirm"
  | "msa"
  | "sign"
  | "pay"
  | "access";

const STAGES: Array<{
  key: FunnelStageKey;
  label: string;
  connectHref: (search: string) => string;
  siteHref: (search: string) => string;
}> = [
  {
    key: "foundation",
    label: "FOUNDATION",
    siteHref: (q) => `https://exfct.com/plans${q}`,
    connectHref: (q) => `https://exfct.com/plans${q}`,
  },
  {
    key: "capabilities",
    label: "CAPABILITIES",
    siteHref: (q) => `https://exfct.com/plans/capabilities${q}`,
    connectHref: (q) => `https://exfct.com/plans/capabilities${q}`,
  },
  {
    key: "confirm",
    label: "CONFIRM",
    siteHref: (q) => `https://connect.exfct.com/order${q}`,
    connectHref: (q) => `/order${q}`,
  },
  {
    key: "msa",
    label: "MSA",
    siteHref: (q) => `https://connect.exfct.com${q ? `/order${q}` : "/order"}`,
    connectHref: (q) => `/order${q}`,
  },
  {
    key: "sign",
    label: "SIGN",
    siteHref: (q) => `https://connect.exfct.com${q ? `/order${q}` : "/order"}`,
    connectHref: (q) => `/order${q}`,
  },
  {
    key: "pay",
    label: "PAY",
    siteHref: (q) => `https://connect.exfct.com${q ? `/order${q}` : "/order"}`,
    connectHref: (q) => `/order${q}`,
  },
  {
    key: "access",
    label: "ACCESS",
    siteHref: (q) => `https://connect.exfct.com/access${q}`,
    connectHref: (q) => `/access${q}`,
  },
];

export function SevenStageMenuBar(props: {
  activeStage: FunnelStageKey;
  mode: "site" | "connect";
  hairlineColor?: string;
}): React.JSX.Element {
  const [search, setSearch] = useState("");
  const hairline = props.hairlineColor ?? "rgba(255, 255, 255, 0.14)";

  useEffect(() => {
    if (typeof window !== "undefined" && window.location.search) {
      setSearch(window.location.search);
    }
  }, []);

  return (
    <nav
      aria-label="7-stage funnel navigation"
      style={{
        display: "flex",
        flex: 1,
        alignItems: "stretch",
        height: "100%",
        overflowX: "auto",
        scrollbarWidth: "none",
      }}
    >
      {STAGES.map((stage) => {
        const isActive = stage.key === props.activeStage;
        const href =
          props.mode === "site"
            ? stage.siteHref(search)
            : stage.connectHref(search);

        return (
          <a
            key={stage.key}
            href={href}
            aria-current={isActive ? "step" : undefined}
            style={{
              flex: 1,
              minWidth: 0,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              height: "100%",
              padding: "0 10px",
              borderRight: `1px solid ${hairline}`,
              fontFamily: "var(--font-montserrat), Montserrat, sans-serif",
              fontSize: "10px",
              fontWeight: isActive ? 600 : 400,
              letterSpacing: "0.2em",
              textTransform: "uppercase",
              textDecoration: "none",
              whiteSpace: "nowrap",
              backgroundColor: isActive
                ? "rgba(201, 162, 39, 0.16)"
                : "transparent",
              color: isActive ? "#C9A227" : "#FFFFFF",
              boxShadow: isActive ? "inset 0 -2px 0 #C9A227" : "none",
              transition: "background-color 150ms ease, color 150ms ease",
            }}
          >
            {stage.label}
          </a>
        );
      })}
    </nav>
  );
}
