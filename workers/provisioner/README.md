# rtfct-provisioner ("ATLAS1")

Sovereign tenant provisioner for RTFCT Connect. Runs as a Cloudflare Worker in
the **CIVITAS LLC** account (`a68c761a76c1510d93e855b68a989f9f`). Connect calls
it after MSA execution; it stands up the tenant's isolated R2 vault and records
it in the `rtfct-core` control-plane D1. No third-party host — the tenant is
created inside the sovereign account with the account's own token.

## Contract (from Connect `src/app/api/provision/route.ts`)

`POST /provision`

- Header `x-rtfct-entity: CIVITAS_LLC`
- Header `x-rtfct-signature: sha256=<hex>` — HMAC-SHA256 of the **raw** JSON body
  under the shared secret. Verified constant-time; a bad/missing signature ⇒ `401`.
- Body: Connect's provisioning payload (`entity`, `checkout_id`, `tier`, `admin`,
  `legal`, `connect.{domain,logo,policy}`).

On success (`200`) it returns the provisioned `customer_id`, `org_slug`,
`vault_bucket`, and mapped `tier`/`retention_class`. Idempotent: re-dispatching
the same checkout reuses the bucket and upserts the customer row.

`GET /health` → liveness.

## What it creates

1. R2 bucket `rtfct-vault-<VAULT_PARENT>-cust-<slug>-001` (via the account API;
   an existing bucket is treated as success).
2. `customers` row (`cust-<slug>-001`) + `tenant_storage_meter` row in `rtfct-core`.

`<slug>` is the first DNS label of the tenant domain.

## Tier mapping (review this)

Connect sells four commercial tiers; `rtfct-core.customers.tier` classifies by
posture (CHECK-constrained). The mapping lives in `src/provision.ts`:

| Connect tier          | core tier         | retention              |
| --------------------- | ----------------- | ---------------------- |
| `foundation`          | `forensic`        | `standard_1095d`       |
| `advanced`            | `forensic`        | `standard_1095d`       |
| `dedicated_substrate` | `dedicated`       | `extended_2555d`       |
| `sovereign_vault`     | `sovereign_vault` | `sovereign_indefinite` |

## Deploy

```bash
cd workers/provisioner
npm install
CLOUDFLARE_API_TOKEN="$CIVITAS_LLC_CLOUDFLARE_API_TOKEN" npx wrangler deploy
# one-time secrets:
CLOUDFLARE_API_TOKEN="$CIVITAS_LLC_CLOUDFLARE_API_TOKEN" npx wrangler secret put PROVISION_HMAC_SECRET
CLOUDFLARE_API_TOKEN="$CIVITAS_LLC_CLOUDFLARE_API_TOKEN" npx wrangler secret put CF_API_TOKEN
```

- `PROVISION_HMAC_SECRET` must equal Connect's `ATLAS1_PROVISION_WEBHOOK_SECRET`.
- `CF_API_TOKEN` is the CIVITAS LLC token (`civitas-llc-cloudflare-api-token` in
  the credentials manager), used only to create R2 buckets.

Connect is then pointed at this worker via `ATLAS1_PROVISION_WEBHOOK_URL`.
