import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { portalRequestMessage, verifyPortalRequest } from "@/lib/portal-billing";

const url = new URL("https://connect.example/api/portal-billing?dealId=d1&pay=1");
const sign = (secret: string, t: number, message: string) => `t=${t},v1=${createHmac("sha256", secret).update(`${t}.${message}`).digest("hex")}`;

describe("verifyPortalRequest", () => {
  const now = 1_800_000_000;
  const message = portalRequestMessage(url);

  it("signs the method, path and query", () => {
    expect(message).toBe("GET /api/portal-billing?dealId=d1&pay=1");
  });

  it("accepts a fresh signature", async () => {
    expect(await verifyPortalRequest("s", sign("s", now, message), message, now)).toBe(true);
  });

  it("rejects another deal, a wrong secret, a stale timestamp and no header", async () => {
    const other = portalRequestMessage(new URL("https://connect.example/api/portal-billing?dealId=d2&pay=1"));
    expect(await verifyPortalRequest("s", sign("s", now, message), other, now)).toBe(false);
    expect(await verifyPortalRequest("s", sign("x", now, message), message, now)).toBe(false);
    expect(await verifyPortalRequest("s", sign("s", now - 301, message), message, now)).toBe(false);
    expect(await verifyPortalRequest("s", null, message, now)).toBe(false);
  });
});
