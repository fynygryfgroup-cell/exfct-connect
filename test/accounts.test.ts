import { describe, expect, it } from "vitest";
import { hashPassword, passwordProblem, verifyPassword } from "@/lib/accounts/crypto";
import { cookieDomain, normalEmail, safeNext } from "@/lib/accounts/http";
import { compose } from "@/lib/accounts/mail";
import { isLocked } from "@/lib/accounts/policy";
import { tenantDomainFromEmail } from "@/lib/tenant-domain";

describe("passwords", () => {
  it("hashes with a fresh salt and verifies only the right password", async () => {
    const a = await hashPassword("correct horse battery staple");
    const b = await hashPassword("correct horse battery staple");
    expect(a).not.toBe(b);
    expect(a.startsWith("pbkdf2-sha256$100000$")).toBe(true);
    expect(await verifyPassword("correct horse battery staple", a)).toBe(true);
    expect(await verifyPassword("correct horse battery stapl", a)).toBe(false);
  });

  it("rejects malformed stored hashes instead of throwing", async () => {
    expect(await verifyPassword("x", "")).toBe(false);
    expect(await verifyPassword("x", "md5$1$a$b")).toBe(false);
  });

  it("refuses short, repetitive and email-derived passwords", () => {
    expect(passwordProblem("short", "ann@acme.com")).toBe("password_too_short");
    expect(passwordProblem("aaaaaaaaaaaaaa", "ann@acme.com")).toBe("password_too_simple");
    expect(passwordProblem("annabelle-2026-secret", "annabelle@acme.com")).toBe("password_contains_email");
    expect(passwordProblem("violet tram 47 lantern", "ann@acme.com")).toBeNull();
  });
});

describe("identity", () => {
  it("needs a company email, which names the org", () => {
    expect(tenantDomainFromEmail("ann@gmail.com")).toBeNull();
    expect(tenantDomainFromEmail("ann@acme.com")).toBe("acme.com");
    expect(normalEmail("  Ann@Acme.COM ")).toBe("ann@acme.com");
    expect(normalEmail("not-an-email")).toBeNull();
  });
});

describe("sessions", () => {
  it("shares the cookie across rtfct.net hosts only", () => {
    expect(cookieDomain("connect.rtfct.net")).toBe(".rtfct.net");
    expect(cookieDomain("portal.rtfct.net:443")).toBe(".rtfct.net");
    expect(cookieDomain("abc.rtfct-connect-72k.pages.dev")).toBeUndefined();
    expect(cookieDomain("evilrtfct.net")).toBeUndefined();
  });

  it("only follows same-site relative redirects", () => {
    expect(safeNext("/portal")).toBe("/portal");
    expect(safeNext("/checkout/select?tier=foundation")).toBe("/checkout/select?tier=foundation");
    expect(safeNext("//evil.com")).toBe("/checkout/select");
    expect(safeNext("https://evil.com")).toBe("/checkout/select");
    expect(safeNext(undefined)).toBe("/checkout/select");
  });

  it("treats a lock as active only until it expires", () => {
    const u = { lockedUntil: new Date(Date.now() + 60_000).toISOString() } as { lockedUntil: string | null };
    expect(isLocked(u)).toBe(true);
    expect(isLocked({ ...u, lockedUntil: new Date(Date.now() - 1).toISOString() })).toBe(false);
  });
});

describe("account mail", () => {
  it("puts the link in the body and never in the subject", () => {
    const m = compose({ kind: "verify_email", name: "Ann", company: "Acme", link: "https://x/#tok", expiresAt: new Date().toISOString() });
    expect(m.text).toContain("https://x/#tok");
    expect(m.subject).not.toContain("tok");
  });
});
