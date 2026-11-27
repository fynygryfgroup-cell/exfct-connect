# STRIPE INTEGRATION (FYNYGRYF GROUP LLC PLATFORM)

One Stripe platform account (FYNYGRYF GROUP LLC) takes every payment; each operating
company is a connected account that receives its share through destination charges.
Plan source: Stripe implementation planner guide `iguide_61VpueNthgDE7jEnB411lyVHYYV9L`.

## ARCHITECTURE

| Area | Choice | Code |
|------|--------|------|
| Funds flow | Destination charges (platform is merchant of record, owns pricing, fees and losses). Separate charges + transfers only if one payment must be split across subsidiaries or held. | `lib/stripe-connect.ts` `destinationFor()` |
| Connected accounts | Accounts v2, `recipient` configuration, Express dashboard, Stripe-hosted onboarding links. v1 `/v1/accounts` is refused by Stripe for platform-owned losses. | `lib/stripe-connect.ts`, `POST /api/stripe/connect/accounts` |
| Entities | `fynygryf` (platform), `rtfct`, `rok-engines`, `consulting`, `publications` | `lib/stripe-entities.ts` |
| SaaS subscriptions | Stripe Billing, flat-rate, hosted Checkout, pay up front, Customer Portal, Smart Retries | `POST /api/stripe/subscribe`, `POST /api/stripe/portal` |
| Catalogue | Mirrored from rtfct.net `/api/plans` (rtfct-website `lib/plans.ts`); plan code = Price `lookup_key`. Connect stores no amounts. | `scripts/stripe-sync-catalog.mjs` |
| Consulting retainers | API-created `send_invoice` invoices, hosted invoice page, card / ACH / bank transfer, idempotent per `reference` | `POST /api/stripe/invoices` |
| Tax | Stripe Tax on Checkout and invoices (`STRIPE_AUTOMATIC_TAX`), tax-exclusive prices | `TAX_CODES` in `lib/stripe-entities.ts` |
| Webhooks | `checkout.session.*`, `invoice.paid`, `invoice.payment_failed`, `customer.subscription.*`, `account.updated`; event id claimed in `stripe_events` so redeliveries run once | `api/stripe/webhook/route.ts`, `lib/stripe-events.ts` |

Product tax codes: SaaS `txcd_10103001`, consulting `txcd_20060048`, downloadable
digital publication `txcd_10302000`, digital periodical subscription `txcd_10303000`.

## KEYS (DO NOT PASTE SECRETS IN CHAT)

1. Stripe Dashboard > Developers > API keys > Create restricted key. Write access:
   Checkout Sessions, Customers, Customer portal, Invoices, Invoice items, Prices,
   Products, Subscriptions, Connect (Accounts, Account links), Tax settings. Read:
   Events, Balance.
2. Save it as `STRIPE_SECRET_KEY` in the secrets manager / Pages project secrets
   (`wrangler pages secret put STRIPE_SECRET_KEY --project-name rtfct-connect`).
3. Developers > Webhooks > Add destination `https://connect.rtfct.net/api/stripe/webhook`
   twice: "Your account" and "Connected accounts", with the events above. Save the
   signing secrets as `STRIPE_WEBHOOK_SECRET` and `STRIPE_CONNECT_WEBHOOK_SECRET`.
4. The publishable key (`pk_`) is not needed server-side (Checkout is hosted).

## BEFORE LIVE

- Stripe Tax: set the head office (Settings > Tax) and add registrations; until then keep
  `STRIPE_AUTOMATIC_TAX=0` or Checkout/invoices with tax will be rejected.
- Billing source of truth: recurring billing is still Lago (`advanceToInvoice()`), and the
  Lago VM is down. Pick one: move deal subscriptions to `subscriptionCheckout()` and retire
  the Lago calls, or keep Stripe to first-payment capture only. Do not run both.
- Onboard each subsidiary (`POST /api/stripe/connect/accounts` with the operator Bearer
  token, open `onboardingUrl`); charges for an entity fail closed with
  `entity_not_onboarded` / `entity_transfers_<status>` until transfers are `active`.
- Run `node scripts/stripe-sync-catalog.mjs` with the live key, then apply D1 migration
  `0014-stripe-billing.sql` remotely.
- Optional platform fee: `STRIPE_PLATFORM_FEE_PERCENT`.
