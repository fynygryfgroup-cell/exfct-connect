import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createEnvelope,
  downloadSignedEnvelope,
  embedSigningUrl,
  signatureBoxToField,
  verifyDocumensoSecret,
} from "@/lib/documenso";

const cfg = { baseUrl: "https://sign.test", apiToken: "api_test" };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

afterEach(() => vi.unstubAllGlobals());

describe("documenso", () => {
  it("places the signature box in percent of a US Letter page from the top-left", () => {
    expect(signatureBoxToField({ page: 3, left: 72, top: 396, width: 306, height: 79.2 })).toEqual({
      type: "SIGNATURE",
      identifier: 0,
      page: 3,
      positionX: 11.76,
      positionY: 50,
      width: 50,
      height: 10,
    });
  });

  it("creates the envelope with Documenso's emails off and returns the signer's token", async () => {
    const calls: { url: string; init: RequestInit }[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init: RequestInit) => {
        calls.push({ url, init });
        if (url.endsWith("/envelope/create")) return json({ id: "envelope_abc" });
        return json({ success: true, recipients: [{ email: "ada@acme-corp.com", token: "tok123" }] });
      }),
    );
    const ref = await createEnvelope(cfg, {
      title: "EXFCT Agreement",
      externalId: "deal-1",
      pdfBase64: btoa("%PDF-1.4"),
      signatureBox: { page: 1, left: 72, top: 600, width: 200, height: 50 },
      signerEmail: "ada@acme-corp.com",
      signerName: "Ada",
    });
    expect(ref).toEqual({ envelopeId: "envelope_abc", recipientToken: "tok123" });
    const payload = JSON.parse(String((calls[0]!.init.body as FormData).get("payload")));
    expect(payload.externalId).toBe("deal-1");
    expect(payload.meta.distributionMethod).toBe("NONE");
    expect(Object.values(payload.meta.emailSettings).every((v) => v === false)).toBe(true);
    expect(payload.recipients[0].fields[0]).toMatchObject({ type: "SIGNATURE", page: 1 });
    expect(JSON.parse(String(calls[1]!.init.body))).toMatchObject({ envelopeId: "envelope_abc", meta: { distributionMethod: "NONE" } });
  });

  it("fails when distribution does not succeed", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => (url.endsWith("/envelope/create") ? json({ id: "envelope_abc" }) : json({ message: "nope" }, 400))),
    );
    await expect(
      createEnvelope(cfg, { title: "t", externalId: "d", pdfBase64: btoa("x"), signerEmail: "a@b.com", signerName: "A" }),
    ).rejects.toThrow("documenso_distribute_failed:nope");
  });

  it("downloads the signed PDF only once the envelope is completed", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json({ status: "PENDING", envelopeItems: [{ id: "item1", order: 1 }] })));
    expect(await downloadSignedEnvelope(cfg, "envelope_abc")).toEqual({ ok: false, error: "documenso_pdf:not_completed" });

    const urls: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        urls.push(url);
        if (url.includes("/download")) return new Response("%PDF-1.7 signed");
        return json({ status: "COMPLETED", envelopeItems: [{ id: "item2", order: 2 }, { id: "item1", order: 1 }] });
      }),
    );
    const got = await downloadSignedEnvelope(cfg, "envelope_abc");
    expect(got.ok).toBe(true);
    expect(urls[1]).toBe("https://sign.test/api/v2/envelope/item/item1/download?version=signed");
  });

  it("keeps signer details in the URL fragment, never the path or query", () => {
    const url = new URL(embedSigningUrl(cfg, "tok 1", { name: "Ada", email: "ada@acme-corp.com" }));
    expect(url.pathname).toBe("/embed/sign/tok%201");
    expect(url.search).toBe("");
    const options = JSON.parse(decodeURIComponent(atob(url.hash.slice(1))));
    expect(options).toMatchObject({ email: "ada@acme-corp.com", lockEmail: true, lockName: true, allowDocumentRejection: false });
  });

  it("accepts only the exact webhook secret", () => {
    expect(verifyDocumensoSecret("s3cret", "s3cret")).toBe(true);
    expect(verifyDocumensoSecret("s3cre", "s3cret")).toBe(false);
    expect(verifyDocumensoSecret("s3creT", "s3cret")).toBe(false);
    expect(verifyDocumensoSecret(null, "s3cret")).toBe(false);
    expect(verifyDocumensoSecret("s3cret", undefined)).toBe(false);
  });
});
