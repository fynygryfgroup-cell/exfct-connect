# rtfct-notify-mailer

Dedicated invoice notification Worker for RTFCT Connect. It accepts the
authenticated notification payload emitted after an invoice is created and
delivers one email through Resend.

## Endpoint

`POST /notify`

The request must include:

```text
Authorization: Bearer <NOTIFY_WEBHOOK_SECRET>
```

`GET /health` returns `{"ok":true}` without authentication.

## Configuration

Secrets are set by name only:

- `NOTIFY_WEBHOOK_SECRET`
- `RESEND_API_KEY`

`NOTIFY_RECIPIENTS` is a comma-separated variable. If unset or empty, it
defaults to `anthony@fynygryfgroup.com,sales@rtfct.net`.

## Deploy

```bash
cd workers/notify-mailer
npm install
CLOUDFLARE_API_TOKEN="$CIVITAS_LLC_CLOUDFLARE_API_TOKEN" npx wrangler deploy
CLOUDFLARE_API_TOKEN="$CIVITAS_LLC_CLOUDFLARE_API_TOKEN" npx wrangler secret put NOTIFY_WEBHOOK_SECRET
CLOUDFLARE_API_TOKEN="$CIVITAS_LLC_CLOUDFLARE_API_TOKEN" npx wrangler secret put RESEND_API_KEY
```
