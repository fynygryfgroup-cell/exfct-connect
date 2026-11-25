import { describe, expect, it } from "vitest";
import {
  RTFCT_CONNECT_ENTITY,
  TIER_TO_CORE,
  TIER_TO_RETENTION,
  customerId,
  hmacSha256Hex,
  parseProvisionPayload,
  slugFromDomain,
  slugify,
  vaultBucketName,
  verifySignature,
} from "../src/provision";

const OPTS = { vaultParent: "civitas", defaultJurisdiction: "US" };

function payload(overrides: Record<string, unknown> = {}) {
  return {
    entity: RTFCT_CONNECT_ENTITY,
    checkout_id: "chk_123",
    tier: { id: "sovereign_vault", name: "Sovereign Vault" },
    admin: { company: "Acme Corp", name: "Jane", email: "jane@acme.com" },
    connect: { domain: "acme-corp.example.com", policy: { rules: [] } },
    ...overrides,
  };
}

describe("slug + name derivation", () => {
  it("slugifies to r2-safe labels", () => {
    expect(slugify("Acme Corp!!")).toBe("acme-corp");
    expect(slugify("  --Weird__Name-- ")).toBe("weird-name");
  });

  it("takes the first dns label as the slug", () => {
    expect(slugFromDomain("acme-corp.example.com")).toBe("acme-corp");
    expect(slugFromDomain("ACME.io")).toBe("acme");
  });

  it("builds a valid r2 bucket name within 63 chars", () => {
    const name = vaultBucketName("civitas", "acme");
    expect(name).toBe("rtfct-vault-civitas-cust-acme-001");
    const long = vaultBucketName("civitas", "x".repeat(200));
    expect(long.length).toBeLessThanOrEqual(63);
    expect(long.endsWith("-001")).toBe(true);
    expect(/^[a-z0-9-]+$/.test(long)).toBe(true);
  });

  it("derives the customer id convention", () => {
    expect(customerId("acme")).toBe("cust-acme-001");
  });
});

describe("tier mapping", () => {
  it("maps every connect tier to a valid core tier + retention", () => {
    expect(TIER_TO_CORE.foundation).toBe("forensic");
    expect(TIER_TO_CORE.advanced).toBe("forensic");
    expect(TIER_TO_CORE.dedicated_substrate).toBe("dedicated");
    expect(TIER_TO_CORE.sovereign_vault).toBe("sovereign_vault");
    expect(TIER_TO_RETENTION.sovereign_vault).toBe("sovereign_indefinite");
    expect(TIER_TO_RETENTION.foundation).toBe("standard_1095d");
  });
});

describe("parseProvisionPayload", () => {
  it("accepts a well-formed payload", () => {
    const r = parseProvisionPayload(payload(), OPTS);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value.customerId).toBe("cust-acme-corp-001");
      expect(r.value.vaultBucket).toBe("rtfct-vault-civitas-cust-acme-corp-001");
      expect(r.value.coreTier).toBe("sovereign_vault");
      expect(r.value.orgName).toBe("Acme Corp");
      expect(r.value.jurisdiction).toBe("US");
    }
  });

  it("carries the Lago customer id so the vault is tied to what is billed", () => {
    const withBilling = parseProvisionPayload(
      payload({ commercial: { lago_customer_id: "deal-123" } }),
      OPTS,
    );
    expect(withBilling.ok && withBilling.value.lagoCustomerId).toBe("deal-123");

    const blank = parseProvisionPayload(payload({ commercial: { lago_customer_id: "  " } }), OPTS);
    expect(blank.ok && blank.value.lagoCustomerId).toBe(null);

    const absent = parseProvisionPayload(payload(), OPTS);
    expect(absent.ok && absent.value.lagoCustomerId).toBe(null);
  });

  it("rejects a foreign entity", () => {
    const r = parseProvisionPayload(payload({ entity: "SOMEONE_ELSE" }), OPTS);
    expect(r).toEqual({ ok: false, error: "entity_mismatch" });
  });

  it("rejects an unknown tier", () => {
    const r = parseProvisionPayload(payload({ tier: { id: "platinum" } }), OPTS);
    expect(r).toEqual({ ok: false, error: "invalid_tier" });
  });

  it("rejects a malformed domain", () => {
    const r = parseProvisionPayload(payload({ connect: { domain: "not a domain" } }), OPTS);
    expect(r).toEqual({ ok: false, error: "invalid_domain" });
  });

  it("falls back to the domain for org name when admin is absent", () => {
    const r = parseProvisionPayload(payload({ admin: null }), OPTS);
    expect(r.ok && r.value.orgName).toBe("acme-corp.example.com");
  });
});

describe("signature verification", () => {
  const secret = "top-secret";
  const raw = JSON.stringify(payload());

  it("accepts a correct sha256= signature over the raw body", async () => {
    const sig = `sha256=${await hmacSha256Hex(secret, raw)}`;
    expect(await verifySignature(secret, raw, sig)).toBe(true);
  });

  it("rejects a tampered body", async () => {
    const sig = `sha256=${await hmacSha256Hex(secret, raw)}`;
    expect(await verifySignature(secret, raw + " ", sig)).toBe(false);
  });

  it("rejects the wrong secret", async () => {
    const sig = `sha256=${await hmacSha256Hex("other", raw)}`;
    expect(await verifySignature(secret, raw, sig)).toBe(false);
  });

  it("rejects a missing or malformed header", async () => {
    expect(await verifySignature(secret, raw, null)).toBe(false);
    expect(await verifySignature(secret, raw, "md5=abc")).toBe(false);
    expect(await verifySignature(secret, raw, "deadbeef")).toBe(false);
  });
});

describe("tenant D1 + retention", () => {
  it("names the tenant D1 rtfct-tnt-<slug>-001 within 64 chars", async () => {
    const { tenantDbName } = await import("../src/provision");
    expect(tenantDbName("acme")).toBe("rtfct-tnt-acme-001");
    expect(tenantDbName("x".repeat(80)).length).toBe(64);
  });
  it("never retains less than 1095 days", async () => {
    const { retentionDays } = await import("../src/provision");
    expect(retentionDays(undefined)).toBe(1095);
    expect(retentionDays(30)).toBe(1095);
    expect(retentionDays(1825)).toBe(1825);
    expect(retentionDays(undefined, 2000)).toBe(2000);
  });
});
