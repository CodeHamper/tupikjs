# Webhooks and idempotency

Inbound webhooks from GitHub and Stripe, verified before the handler runs, plus an API route that accepts
retries safely with `Idempotency-Key`.

![Signed GitHub delivery, replay, bad signature and an idempotent refund](./docs/terminal.svg)

- `POST /webhooks/github`: `webhookSignature({ preset: 'github' })` checks `x-hub-signature-256` (HMAC-SHA256,
  constant time). GitHub sends no timestamp, so a replay is caught by its delivery id (`x-github-delivery`).
- `POST /webhooks/stripe`: `webhookSignature({ preset: 'stripe' })` checks `t=...,v1=...`; a signature older than
  5 minutes is refused, and the event id dedups Stripe's retries.
- `POST /refunds`: merchant API key (`apiKey()`, only its SHA-256 is looked up), rate limit per merchant and
  `idempotency({ required: true })`: a retried key replays the first response, the same key with another body
  answers 422.

Delivery ids and stored responses live in a `TtlStore`: `MemoryTtlStore` on one Node.js instance, `D1TtlStore` on
Workers or with several instances.

```bash
GITHUB_WEBHOOK_SECRET=... STRIPE_WEBHOOK_SECRET=... MERCHANT_KEY_HASH=... pnpm start
pnpm check
```

`src/app.ts` exports `createWebhooksApp(config)`; `src/server.ts` reads the environment with `@tupik/env`
(it does not start with a missing or short secret); `test/support.ts` wires test secrets and is also the module
`tupik audit` and `tupik fuzz` load. The tests sign requests the way the providers do: valid, wrong secret,
body changed after signing, an old Stripe timestamp (replay) and a repeated delivery.

## Audit

`0 errors, 2 warnings, 2 notes`. The notes are the two public webhook routes (providers do not sign in). The
warnings, `write-without-rate-limit` on both webhook routes, are accepted here: the signature is checked before
any work, the body is capped at 1 MiB, and the callers are the providers' own servers. Limit them at the edge
(Cloudflare WAF, your proxy) if you need to. `/refunds` has its own per-merchant limit.
