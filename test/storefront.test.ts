import { describe, expect, it } from "vitest";
import { EXFCT_STOREFRONT, STOREFRONTS, storefrontForHost } from "@/lib/storefront";

describe("storefronts", () => {
  it("picks the live storefront by host and defaults to EXFCT", () => {
    expect(storefrontForHost("connect.exfct.com").key).toBe("rtfct");
    expect(storefrontForHost("Connect.RTFCT.net:443").brandName).toBe("EXFCT");
    expect(storefrontForHost("unknown.example")).toBe(EXFCT_STOREFRONT);
    expect(storefrontForHost(null)).toBe(EXFCT_STOREFRONT);
  });

  it("never selects scaffold storefronts", () => {
    const scaffold = STOREFRONTS.filter((s) => s.status === "scaffold");
    expect(scaffold.map((s) => s.vertical)).toEqual(["DESIGN_BUILD", "ADVISORY"]);
    const withHost = scaffold.map((s) => ({ ...s, hosts: ["connect.leavitthaas.example"] }));
    expect(storefrontForHost("connect.leavitthaas.example", [EXFCT_STOREFRONT, ...withHost])).toBe(EXFCT_STOREFRONT);
  });

  it("sells EXFCT through CIVITAS GROUP LLC", () => {
    expect(EXFCT_STOREFRONT.entity.legalName).toBe("CIVITAS GROUP LLC");
    expect(EXFCT_STOREFRONT.product).toBe("RTFCT");
  });
});
