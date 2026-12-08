#!/usr/bin/env node
/**
 * Mirrors the canonical plan catalogue (exfct.com /api/plans, built from
 * rtfct-website lib/plans.ts) into Stripe Billing Products and Prices. Plan
 * codes become Price lookup keys, so Connect never stores an amount. A changed
 * amount creates a new Price and moves the lookup key to it. Safe to re-run.
 *
 *   STRIPE_SECRET_KEY=sk_test_... node scripts/stripe-sync-catalog.mjs [--dry-run]
 */
const key = process.env.STRIPE_SECRET_KEY?.trim();
const site = (process.env.RTFCT_SITE_URL?.trim() || "https://exfct.com").replace(/\/+$/, "");
const dry = process.argv.includes("--dry-run");
if (!key) throw new Error("STRIPE_SECRET_KEY is not set");

const TAX = { saas: "txcd_10103001", consulting: "txcd_20060048", digital: "txcd_10302000" };

async function stripe(method, path, params) {
  const body = params ? new URLSearchParams(flatten(params)).toString() : undefined;
  const url = `https://api.stripe.com/v1${path}${method === "GET" && body ? `?${body}` : ""}`;
  const res = await fetch(url, {
    method,
    headers: { authorization: `Bearer ${key}`, "content-type": "application/x-www-form-urlencoded" },
    body: method === "GET" ? undefined : body,
  });
  const json = await res.json();
  if (!res.ok) throw new Error(`${method} ${path}: ${json.error?.message ?? res.status}`);
  return json;
}

function flatten(obj, prefix = "", out = []) {
  for (const [k, v] of Object.entries(obj)) {
    const name = prefix ? `${prefix}[${k}]` : k;
    if (v === undefined) continue;
    if (Array.isArray(v)) v.forEach((x, i) => (typeof x === "object" ? flatten(x, `${name}[${i}]`, out) : out.push([`${name}[${i}]`, String(x)])));
    else if (v && typeof v === "object") flatten(v, name, out);
    else out.push([name, String(v)]);
  }
  return out;
}

async function ensureProduct(id, name, description, taxCode, entity) {
  const meta = { entity, source: "rtfct-website/lib/plans.ts" };
  if (dry) return console.log(`product ${id} (${taxCode})`);
  try {
    await stripe("GET", `/products/${id}`);
    await stripe("POST", `/products/${id}`, { name, description, tax_code: taxCode, metadata: meta, active: true });
  } catch (e) {
    if (!String(e.message).includes("No such product")) throw e;
    await stripe("POST", "/products", { id, name, description, tax_code: taxCode, metadata: meta });
  }
}

async function ensurePrice(productId, code, amountDollars, interval) {
  const cents = Math.round(amountDollars * 100);
  const found = (await stripe("GET", "/prices", { "lookup_keys[]": code, active: "true", limit: 1 })).data[0];
  if (found && found.unit_amount === cents && found.recurring?.interval === interval && found.product === productId) return console.log(`= ${code}`);
  if (dry) return console.log(`${found ? "~" : "+"} ${code} ${cents} usd/${interval}`);
  await stripe("POST", "/prices", {
    product: productId,
    currency: "usd",
    unit_amount: cents,
    recurring: { interval },
    tax_behavior: "exclusive",
    lookup_key: code,
    transfer_lookup_key: found ? "true" : undefined,
    metadata: { plan_code: code },
  });
  if (found) await stripe("POST", `/prices/${found.id}`, { active: "false" });
  console.log(`${found ? "~" : "+"} ${code}`);
}

const res = await fetch(`${site}/api/plans`, { headers: { accept: "application/json" } });
if (!res.ok) throw new Error(`${site}/api/plans: ${res.status}`);
const cat = await res.json();
const plans = [...(cat.record ?? []), ...(cat.clearance ?? []), ...(cat.addons ?? []), ...(cat.builder ? [cat.builder] : [])];
if (!plans.length) throw new Error("plan catalogue is empty");

for (const p of plans) {
  // Product ids keep their original prefix (ids are immutable); names are what customers see.
  const productId = `rtfct-${p.base}`;
  await ensureProduct(productId, `EXFCT ${p.name.toUpperCase()}`, p.fit, TAX.saas, "rtfct");
  await ensurePrice(productId, p.yearly.code, p.yearly.amount, "year");
  await ensurePrice(productId, p.monthly.code, p.monthly.amount, "month");
}
// Amounts for these are set per invoice line / per sale; the products carry the tax code and owning entity.
await ensureProduct("consulting-retainer", "CONSULTING RETAINER", "Management consulting retainer", TAX.consulting, "consulting");
await ensureProduct("digital-publication", "DIGITAL PUBLICATION", "Downloadable digital publication", TAX.digital, "publications");
console.log(`synced ${plans.length} plans from ${site}${dry ? " (dry run)" : ""}`);
