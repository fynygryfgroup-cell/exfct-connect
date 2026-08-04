# rtfct-connect

Standalone extraction of the RTFCT **Connect** onboarding app (tenant provisioning, MSA/order-form execution, pre-flight intake, wire provisioning, enterprise invoicing). Previously `RAD04-RTFCT/web-client` inside the `rtfct-vlt` monorepo; split out here (with history) as its own deployable Next.js 14 app.

## Stack
- Next.js 14 (App Router), React 18, TypeScript
- Tailwind CSS
- Prisma (SQLite locally via `DATABASE_URL`)
- Stripe, AWS S3 SDK (Cloudflare R2), n8n webhooks
- Deploys via Cloudflare `@cloudflare/next-on-pages`

## Local setup
```bash
pnpm install            # runs `prisma generate` via postinstall
cp .env.example .env    # fill in secrets (see below)
pnpm run db:push        # create the local SQLite dev DB from prisma/schema.prisma
pnpm run dev            # http://localhost:3050
```

## Scripts
- `pnpm run dev` — dev server (port `WEB_CLIENT_PORT`, default 3050)
- `pnpm run build` — `prisma generate` + `next build`
- `pnpm run build:cloudflare` — build + `next-on-pages`
- `pnpm run typecheck` — `tsc --noEmit`
- `pnpm run db:push` — apply the Prisma schema to `DATABASE_URL`

## Data model
- `prisma/schema.prisma` — canonical Prisma schema (vendored from the monorepo's `@rtfct/schema`).
- `prisma/gaas-schema.sql` — canonical DDL the Prisma schema mirrors.
- `prisma/d1/migrations/` — Cloudflare D1 migrations (production data plane).

## Environment
See `.env.example` for the full list (Stripe, `DATABASE_URL`, Connect bearer, R2 staging, n8n webhooks, Resend). All values there are placeholders — supply real secrets via `.env` / deployment env, never commit them.

## Deployments (Cloudflare Pages, two accounts)
Connect runs from one codebase in two Cloudflare accounts, each with its own
`rtfct-connect-db` D1 (same `prisma/d1/migrations`):

- **CIVITAS LLC** (`a68c761a…`) — sovereign primary. Config: `wrangler.civitas-llc.toml`.
  Provisioning is wired to the in-account `rtfct-provisioner` worker (see
  `workers/provisioner`) via `ATLAS1_PROVISION_WEBHOOK_URL/SECRET`.
- **FYNYGRYF** (`5ede…`) — intact warm fallback (its Pages project + D1 are untouched); `connect.rtfct.net` traffic is routed past it to LLC by `workers/router`. Config: `wrangler.toml`.

`wrangler pages deploy` does not accept `-c`, so to deploy the LLC copy, deploy
with `wrangler.civitas-llc.toml` in the default config slot (see that file's header).

### connect.rtfct.net cutover
The `rtfct.net` zone is in FYNYGRYF, so the public hostname can't attach directly
to an LLC Pages project. `workers/router` is a small reverse-proxy worker deployed
in FYNYGRYF on the route `connect.rtfct.net/*` that forwards to the LLC Pages
deployment (`ORIGIN`). This overrides the FYNYGRYF Pages custom domain without
touching it — delete the route to fall back. Deploy:
`wrangler deploy -c workers/router/wrangler.toml` (FYNYGRYF token).

## What changed vs. the monorepo copy
- `generate:schema` now runs a local `prisma generate` (was `pnpm -w run generate:schema`).
- `src/lib/prisma.ts` `DATABASE_URL` default → `file:./prisma/dev.db` (was `file:../../shared/schema/dev.db`).
- `tsconfig.json` inlines the former `../../tsconfig.base.json` (no workspace parent).
- Dropped `dev:all` workspace passthrough; added `db:push` + `postinstall`.
