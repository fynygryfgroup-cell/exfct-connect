import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CONTRACTING_ENTITY, EMAIL_BRANDS, EMAIL_BRAND_KITS, LEGAL_FOOTER } from "@/lib/email/brands";
import { EMAIL_TEMPLATES, EmailFieldError, buildManifest, renderEmail } from "@/lib/email/templates";
import { fnv1a, trackingBrand, trackingHeader, vaultBucket } from "@/lib/email/tracking";

vi.mock("@/lib/funnel", () => ({ recordFunnelEvent: vi.fn(async () => undefined) }));

const filled = (id: string) => {
  const t = EMAIL_TEMPLATES.find((x) => x.id === id)!;
  return Object.fromEntries(t.fields.map((f) => [f.name, f.name.endsWith("url") ? "https://example.com/x" : `v-${f.name}`]));
};

describe("email templates", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.RTFCT_ACCESS_WEBHOOK_URL;
    delete process.env.RTFCT_NOTIFY_WEBHOOK_URL;
  });

  it("render HTML and text with the sigil, legal footer and tracking header for every brand", () => {
    for (const brand of EMAIL_BRANDS) {
      for (const t of EMAIL_TEMPLATES) {
        const e = renderEmail(t.id, brand, { ...filled(t.id), "crm-deal-id": "d1", "simbio-ref": "S-1", "client-slug": "acme", "vault-bucket": "" });
        for (const out of [e.html, e.text]) {
          expect(out).toContain(CONTRACTING_ENTITY);
          expect(out).toContain(LEGAL_FOOTER);
          expect(out).toContain(e.tracking);
        }
        expect(e.html).toContain(EMAIL_BRAND_KITS[brand].sigil.src);
        expect(e.html).toContain("font-family:Montserrat");
        expect(e.html).not.toMatch(/font-weight:\s*(bold|[5-9]00)|font-style:\s*italic|<b>|<strong>|<i>|<em>/);
        expect(e.html).not.toMatch(/<style|<link/);
        expect(e.headers["X-FYN-Tracking"]).toBe(e.tracking);
        expect(e.tracking).toMatch(new RegExp(`^FYN-TRK/1 · CRM d1 · SPMS S-1 · VLT acme-vlt/08-VLT · ${trackingBrand(brand)}/${t.id} · [0-9a-f]{8}$`));
      }
    }
  });

  it("uses each brand's own palette; HEART prints its stand-in notice", () => {
    const html = (b: (typeof EMAIL_BRANDS)[number]) => renderEmail("inquiry-ack", b, filled("inquiry-ack")).html;
    expect(html("rtfct")).toContain("#C9A227");
    expect(html("rtfct")).not.toMatch(/#2E3D57|#B87333/);
    expect(html("civitas-group")).not.toMatch(/#C9A227|#8A7020/);
    expect(html("regulation-registry")).toContain("#1A2730");
    expect(html("civitas-heart")).toContain("STAND-IN PALETTE");
    expect(html("civitas-group")).not.toContain("STAND-IN");
  });

  it("escapes merge fields and drops non-https links", () => {
    const e = renderEmail("inquiry-ack", "rtfct", { "contact-name": "<script>x</script>", "booking-url": "javascript:alert(1)" });
    expect(e.html).not.toContain("<script>");
    expect(e.html).not.toContain('href="javascript');
  });

  it("refuses to render without required fields", () => {
    expect(() => renderEmail("welcome-packet", "rtfct", { "contact-name": "A" })).toThrow(EmailFieldError);
  });

  it("computes the same tracking check as brand-center", () => {
    expect(fnv1a("")).toBe("811c9dc5");
    expect(vaultBucket("Acme Corp-vlt")).toBe("acme-corp-vlt");
    expect(trackingHeader({ crmDealId: "d1", simbioRef: "S-1", clientSlug: "acme", brand: "rtfct", doctype: "proposal" })).toBe(
      `FYN-TRK/1 · CRM d1 · SPMS S-1 · VLT acme-vlt/08-VLT · exfct/proposal · ${fnv1a("d1|S-1|acme-vlt|exfct|proposal")}`,
    );
  });

  it("committed manifest.json matches the templates (run pnpm email:build)", () => {
    const committed = JSON.parse(readFileSync(join(__dirname, "../src/lib/email/templates/manifest.json"), "utf8"));
    expect(committed).toEqual(JSON.parse(JSON.stringify(buildManifest())));
    expect(committed.templates.find((t: { id: string }) => t.id === "nudge-renewal").sequence.map((s: { day: number }) => s.day)).toEqual([0, 3, 7]);
  });

  it("access_ready carries the rendered email; invoice_created leaves the email to invoice.finalized", async () => {
    const bodies: Record<string, unknown>[] = [];
    vi.stubGlobal("fetch", vi.fn(async (_u: string, init: { body: string }) => {
      bodies.push(JSON.parse(init.body));
      return new Response("{}", { status: 200 });
    }));
    process.env.RTFCT_ACCESS_WEBHOOK_URL = "https://n8n.example/access";
    process.env.RTFCT_NOTIFY_WEBHOOK_URL = "https://n8n.example/notify";
    const { notifyAccessReady, notifyInvoiceCreated } = await import("@/lib/notify");
    await notifyAccessReady({
      dealId: "d1", company: "Acme", contactName: "Ada", contactEmail: "a@acme.com", planCode: "firm-yearly", amountCents: 1,
      tenantId: "t1", accessUrl: "https://connect.rtfct.net/access#t=abc", expiresAt: "2027-01-01", vaultBucket: "tenant-t1-vault",
    });
    await notifyInvoiceCreated({
      dealId: "d1", company: "Acme", planCode: "firm-yearly", planName: "Firm", amountCents: 400000, contactEmail: "a@acme.com", contactName: "Ada",
    });
    type Sent = { email: { template: string; html: string; text: string; tracking: string } };
    const access = bodies[0] as Sent;
    const invoice = bodies[1] as Sent;
    expect(access.email.template).toBe("welcome-packet");
    expect(access.email.html).toContain("tenant-t1-vault");
    expect(access.email.tracking).toContain("VLT tenant-t1-vault/08-VLT");
    expect(access.email.text).toContain("https://connect.rtfct.net/access#t=abc");
    expect(access.email.tracking).toContain("CRM d1");
    expect((invoice as { email?: unknown }).email).toBeUndefined();
    const issued = renderEmail("payment-confirmation", "rtfct", { "contact-name": "Ada", company: "Acme", status: "invoice-issued", reference: "d1", amount: "USD 4,000.00", "invoice-url": "https://invoice.stripe.com/i/x" });
    expect(issued.html).toContain("https://invoice.stripe.com/i/x");
    expect(issued.text).toContain("USD 4,000.00");
  });
});

describe("registry templates", () => {
  const link = "https://connect.regulation-registry.com/registry/welcome?order=rr-00000000-0000-0000-0000-000000000000#k=" + "a".repeat(64);
  it("key-ready carries the one-time link, portal signup and Anthony's wordmark", () => {
    const m = renderEmail("registry-key-ready", "regulation-registry", {
      company: "Acme LLC", "invoice-id": "RR-00000000-0000-F001", "key-link": link, email: "a@acme.com", "portal-url": "https://portal.regulation-registry.com",
    });
    expect(m.subject).toBe("Your Regulation Registry Enterprise key is ready");
    expect(m.html).toContain(link.replace("#", "#"));
    expect(m.html).toContain("https://portal.regulation-registry.com/account/signup");
    expect(m.html).toContain("registry-wordmark-v02.png");
  });
  it("overdue keeps the MSA 5.5 dates and billing-agent line", () => {
    const m = renderEmail("registry-overdue", "regulation-registry", {
      "invoice-id": "RR-1-F002", amount: "$2,500.00", "due-date": "2027-01-01", "days-overdue": "5", "order-id": "rr-1", "read-only-on": "2027-01-16", "revoke-on": "2027-01-31",
    });
    expect(m.subject).toBe("Regulation Registry invoice RR-1-F002 is overdue");
    expect(m.text).toContain("section 5.5");
    expect(m.text).toContain("2027-01-31");
    expect(m.text).toContain("FYNYGRYF GROUP LLC, billing agent for CIVITAS GROUP LLC");
  });
  it("trial-verify carries the activation link", () => {
    const t = "https://regulation-registry.com/trial/?t=rrv-" + "b".repeat(48);
    const m = renderEmail("registry-trial-verify", "regulation-registry", { "activate-link": t });
    expect(m.subject).toBe("ACTIVATE YOUR REGULATION REGISTRY TRIAL");
    expect(m.html).toContain(t);
  });
  it("brands without a wordmark keep the text header", () => {
    expect(EMAIL_BRAND_KITS.rtfct.wordmark).toBeUndefined();
  });
});
