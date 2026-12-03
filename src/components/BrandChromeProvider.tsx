"use client";

import { createContext, useContext, type ReactNode } from "react";
import { FALLBACK_CHROME, type BrandChrome } from "@/lib/brand-theme";

const BrandChromeContext = createContext<BrandChrome>(FALLBACK_CHROME);

export function BrandChromeProvider(props: { value: BrandChrome; children: ReactNode }): JSX.Element {
  return <BrandChromeContext.Provider value={props.value}>{props.children}</BrandChromeContext.Provider>;
}

export function useBrandChrome(): BrandChrome {
  return useContext(BrandChromeContext);
}
