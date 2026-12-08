"use client";

import { useEffect, useState } from "react";

export type DealView = {
  dealId: string;
  state: string;
  company: string;
  planName: string;
  amountCents: number;
  interval: string;
  schedules: { id: string; title: string }[];
  signUrl: string | null;
  invoiced: boolean;
  stripe: boolean;
  paymentCaptured: boolean;
  /** Portal sign-up for the signer, once the agreement is signed. */
  portalUrl?: string | null;
  error: string | null;
};

/** Polls the buyer-facing deal view (which also advances the deal one stage per call). */
export function useDeal(dealId: string, intervalMs = 8000): { deal: DealView | null; error: string | null } {
  const [deal, setDeal] = useState<DealView | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    const load = async () => {
      const res = await fetch(`/api/onboarding/deal/${dealId}`, { cache: "no-store" });
      const body = (await res.json().catch(() => ({ error: "bad_response" }))) as DealView & { error?: string };
      if (!live) return;
      if (res.ok) setDeal(body);
      else setError(body.error ?? "unavailable");
    };
    void load();
    const t = setInterval(() => void load(), intervalMs);
    return () => {
      live = false;
      clearInterval(t);
    };
  }, [dealId, intervalMs]);
  return { deal, error };
}
