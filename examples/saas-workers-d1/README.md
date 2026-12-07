# Multi-tenant SaaS on Workers + D1

A clinic API where every doctor signs in, works inside a workspace (tenant) and only sees the patients they
created. It runs on Cloudflare Workers with D1; the tests run the same app on Node.js with SQLite.

![Sign-up, login, a tenant scoped patient and a BOLA 404](./docs/terminal.svg)

| Concern | Where | How |
| --- | --- | --- |
| Environment | `src/env.ts`, `src/worker.ts` | `@tupik/env`: `SESSION_SECRET`, `APP_ORIGIN`, the `DB` (D1) and `RATE_LIMITER` (Durable Object) bindings, checked on the first request |
| Sign-up and sign-in | `src/auth.ts` | Argon2id from `@tupik/password` (`needsRehash` upgrades old hashes), same cost for unknown emails, 10 attempts per minute per IP |
| Session | `src/app.ts` | `session()` with `D1SessionStore` (the table keeps only `sha256(id)`), `csrf({ session, origins })` |
| Tenant | `src/patients.ts` | `tenant({ from: 'header', verify })`: `x-workspace-id` is used only after the membership query |
| BOLA | `src/patients.ts` | `access: { owner }`: another doctor's patient answers 404, even in the same workspace |
| Data classes | `src/patients.ts`, `src/auth.ts` | `email` is `pii`, `diagnosis` is `health`, `password` is `secret`; classified once on the fields, so `extend` and `z.array` keep them; `tupik audit`, OpenAPI (`x-data-class`) and `tupik fuzz` read them |
| Errors | `src/context.ts` | `defineErrors` + `ctx.fail('EMAIL_TAKEN')`: RFC 9457 with a typed `code` |
| Rate limit | `src/app.ts`, `src/worker.ts` | `DurableObjectRateLimitStore`; the Worker exports `RateLimitDurableObject` |
| OpenAPI | `GET /openapi.json` | `generateOpenApiDocument` with the session cookie scheme |
| Data subject requests | `src/app.ts` | `defineSubjectRequests`: `GET /privacy/export`, `DELETE /privacy/data` (anonymises the account, signs it out everywhere) |

## Tests

`pnpm check` needs Node.js 22.13 or newer (`node:sqlite`). No network and no Wrangler:

- `test/support/d1.ts`: the D1 API over `node:sqlite`, with `migrations/*.sql` applied in order.
- `test/support/durable-object.ts`: the `RATE_LIMITER` binding running the real `RateLimitDurableObject`.
- `test/support/browser.ts`: a browser tab (cookie jar, CSRF header, selected workspace).
- `test/patients.test.ts`: the typed client (`createTypedClient<SaasApp>`) end to end.
- `test/security.test.ts`: `generateAccessTests` (401 for anonymous, owner served, other doctor 404) and `fuzz`
  with both doctors and a foreign patient id; `principals.anonymous` carries a guest's CSRF pair, so requests
  without a principal pass `csrf()` and get their 401 from `access`.

`test/support/app.ts` builds a complete local environment; `tupik audit` and `tupik fuzz` load it too.

## Local development

`pnpm dev` starts the Worker locally with `wrangler dev` (the `dev` script in `package.json`): use it to
try the API against local bindings before deploying. The test suite above needs neither Wrangler nor network.

## Deploy

```bash
npx wrangler d1 create tupik-saas                        # paste the id into wrangler.jsonc
npx wrangler d1 migrations apply tupik-saas --remote
npx wrangler secret put SESSION_SECRET                   # 32+ random characters
npx wrangler deploy
```

Set `APP_ORIGIN` in `wrangler.jsonc` to the origin of your front end (CSRF rejects writes from any other
`Origin`). Sessions use `__Host-` cookies, so the API must be served over HTTPS on the same site as the front end.

Argon2id with the OWASP profile takes about 50 ms of CPU, over the 10 ms limit of the Workers free plan. Use the
paid plan, or `hashPassword(password, { profile: 'light' })` until you can, and let `needsRehash` move users to
the OWASP profile at their next sign-in.

## Audit

`0 errors, 3 warnings, 6 notes`.

- Notes: the public routes (`GET /auth/me`, `POST /auth/signup`, `POST /auth/login`, `GET /openapi.json`), and
  `public-sensitive-data` on sign-up and sign-in, accepted on the route with
  `tags: [acceptAudit('public-sensitive-data', '<reason>')]`: their bodies are classified (`email` and `name` are
  `pii`, `password` is `secret`) and the report prints `accepted: <reason>`.
- Warnings, `sensitive-data` on the patient routes: the inventory of routes that handle `pii`/`health`. They are
  authenticated, tenant scoped and owner checked; record purpose and legal basis with `tupik data-map --config`.
