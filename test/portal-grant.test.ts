import { describe, expect, it } from "vitest";
import { PORTAL_GRANT_DAYS, signPortalGrant } from "@/lib/portal-grant";
import { hmacSha256Hex } from "@/lib/edge-crypto";

const decode = (part: string) => JSON.parse(atob(part.replace(/-/g, "+").replace(/_/g, "/"))) as Record<string, unknown>;

describe("portal sign-up grant", () => {
  it("binds the lower-cased signer email, name and company to an expiry under the events secret", async () => {
    const now = Date.UTC(2026, 11, 9);
    const grant = await signPortalGrant({ email: " Dana@Acme.COM ", name: "Dana Ruiz", company: "Acme" }, "s3cret", now);
    const [v, payload, mac] = grant.split(".");
    expect(v).toBe("v1");
    expect(decode(payload!)).toEqual({ email: "dana@acme.com", name: "Dana Ruiz", company: "Acme", exp: now / 1000 + PORTAL_GRANT_DAYS * 86400 });
    expect(mac).toBe(await hmacSha256Hex("s3cret", `portal-signup-grant.v1.${payload}`));
    expect(mac).not.toBe(await hmacSha256Hex("other", `portal-signup-grant.v1.${payload}`));
  });

  it("is URL-fragment safe for non-ASCII names", async () => {
    const grant = await signPortalGrant({ email: "a@acme.com", name: "Zoë Ångström", company: "Acme/Ø" }, "k");
    expect(grant).toMatch(/^v1\.[A-Za-z0-9_-]+\.[0-9a-f]{64}$/);
  });
});
