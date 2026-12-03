import { describe, expect, it, vi } from "vitest";
vi.mock("@/lib/prisma", () => ({ prisma: {} }));
import { consumerForDomain, fetchMsa, msaVersion, signedCopy } from "@/lib/registry-orders";

describe("registry orders", () => {
  it("names the consumer from the domain with dashes only", () => {
    expect(consumerForDomain("Acme.co.uk")).toBe("acme-co-uk");
  });

  it("reads the MSA version and hashes the exact bytes", async () => {
    const text = "REGULATION REGISTRY\n\nVersion 1.0 — Effective 3 December 2026\n";
    expect(msaVersion(text)).toBe("1.0");
    const msa = await fetchMsa((async () => new Response(text)) as typeof fetch);
    expect(msa?.sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(await fetchMsa((async () => new Response("", { status: 404 })) as typeof fetch)).toBeNull();
  });

  it("appends the signature record to the agreement", () => {
    const copy = signedCopy("MSA TEXT", {
      signerName: "Jane Roe", signerTitle: "CTO", company: "Acme", email: "jane@acme.com", signedAt: "2026-12-03T00:00:00Z",
      ip: "203.0.113.1", userAgent: "UA", msaVersion: "1.0", msaSha256: "ab".repeat(32),
    }, "rr-1");
    expect(copy.startsWith("MSA TEXT")).toBe(true);
    expect(copy).toContain("Signed by: Jane Roe, CTO");
    expect(copy).toContain(`Agreement sha256: ${"ab".repeat(32)}`);
  });
});
