import { describe, expect, it } from "vitest";
import { funnelPosition } from "@/components/ConnectFrame";

const DEAL = "0b6a1d2e-3f4a-4b5c-8d9e-0f1a2b3c4d5e";

describe("funnelPosition", () => {
  it("marks each funnel step and its BACK target", () => {
    expect(funnelPosition("/order")).toEqual({ step: 0, back: null });
    expect(funnelPosition(`/legal/${DEAL}`)).toEqual({ step: 1, back: "/order" });
    expect(funnelPosition(`/sign/${DEAL}`)).toEqual({ step: 2, back: `/legal/${DEAL}` });
    expect(funnelPosition(`/checkout/${DEAL}`)).toEqual({ step: 3, back: `/legal/${DEAL}` });
    expect(funnelPosition("/access")).toEqual({ step: 4, back: null });
  });

  it("treats legal documents and account pages as off-funnel", () => {
    expect(funnelPosition("/legal/terms").step).toBe(-1);
    expect(funnelPosition("/account/login").step).toBe(-1);
    expect(funnelPosition("/checkout/select").step).toBe(-1);
  });
});
