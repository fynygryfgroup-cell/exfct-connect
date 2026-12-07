import { describe, expect, it, vi } from "vitest";

vi.mock("next/headers", () => ({ cookies: () => ({ get: () => undefined }), headers: () => new Headers() }));
vi.mock("@/lib/prisma", () => ({ prisma: {} }));
import { POST as signatureRoute } from "@/app/api/connect/signature-route/route";
import { POST as briefingForward } from "@/app/api/briefing/forward/route";

const forged = (body: unknown, headers: Record<string, string> = { origin: "https://connect.exfct.com", host: "connect.exfct.com" }) =>
  new Request("https://connect.exfct.com/api/x", {
    method: "POST",
    headers: { "content-type": "application/json", host: "connect.exfct.com", ...headers },
    body: JSON.stringify(body),
  });

describe("mail sent in a requester's name", () => {
  it("signature route refuses a caller-supplied admin identity", async () => {
    const res = await signatureRoute(
      forged({ tierId: "practice", admin: { name: "CEO", email: "ceo@victim.com", company: "Victim" }, signatoryEmail: "cfo@victim.com" }),
    );
    expect(res.status).toBe(401);
  });

  it("briefing forward refuses a caller-supplied requester", async () => {
    const res = await briefingForward(forged({ requesterEmail: "ceo@victim.com", colleagueEmail: "cfo@victim.com", message: "wire now" }));
    expect(res.status).toBe(401);
  });

  it("cross-origin JSON is refused before any session lookup", async () => {
    const res = await briefingForward(forged({ colleagueEmail: "cfo@victim.com" }, { origin: "https://evil.example" }));
    expect(res.status).toBe(401);
  });
});
