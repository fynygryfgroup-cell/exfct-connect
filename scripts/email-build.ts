// Writes out/email/<brand>/<template>.html (+ .txt) with sample merge fields, and
// src/lib/email/templates/manifest.json for n8n. Run: pnpm email:build
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { EMAIL_BRANDS } from "../src/lib/email/brands";
import { EMAIL_TEMPLATES, buildManifest, renderEmail } from "../src/lib/email/templates";

const ROOT = join(__dirname, "..");
const sample = (name: string) => `{{${name}}}`;
const URLS: Record<string, string> = {
  "booking-url": "https://civitasllc.com/contact", "discovery-brief-url": "https://civitasllc.com/contact",
  "portal-url": "https://portal.rtfct.net", "checkout-url": "https://checkout.stripe.com", "access-url": "https://connect.rtfct.net/access",
  "action-url": "https://portal.rtfct.net", "invoice-url": "https://invoice.stripe.com",
  "receipt-url": "https://invoice.stripe.com", "export-url": "https://portal.rtfct.net",
};

async function main() {
  for (const brand of EMAIL_BRANDS) {
    const dir = join(ROOT, "out/email", brand);
    await mkdir(dir, { recursive: true });
    for (const t of EMAIL_TEMPLATES) {
      const fields = Object.fromEntries(t.fields.map((f) => [f.name, URLS[f.name] ?? sample(f.name)]));
      if (t.id === "payment-confirmation") fields.status = "invoice-issued";
      if (t.id === "usage-threshold") fields.level = "warning";
      if (t.sequence) fields.step = "1";
      const e = renderEmail(t.id, brand, { ...fields, "crm-deal-id": sample("crm-deal-id"), "simbio-ref": sample("simbio-ref"), "client-slug": "client" });
      await writeFile(join(dir, `${t.id}.html`), e.html);
      await writeFile(join(dir, `${t.id}.txt`), e.text);
      console.log(`out/email/${brand}/${t.id}.html`);
    }
  }
  await writeFile(join(ROOT, "src/lib/email/templates/manifest.json"), `${JSON.stringify(buildManifest(), null, 2)}\n`);
  console.log("src/lib/email/templates/manifest.json");
}

main().catch((e) => { console.error(e); process.exit(1); });
