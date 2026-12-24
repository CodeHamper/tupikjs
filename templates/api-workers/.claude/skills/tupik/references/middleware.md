# Middleware

All middleware comes from `@tupik/middleware` (Web Standards only; runs on Node, Bun and Workers). Order
matters twice:

- `app.use(...)` runs for every route (and for 404/405/OPTIONS, so CORS can answer preflights); `module.use(...)`
  runs only for that module's routes **declared after the call**.
- Middleware runs before access: `authenticate` can read what a session, JWT or API key middleware stored.

## A production stack

```ts compile
import { createApp, createModule } from '@tupik/core';
import { defineEnv, secret, url } from '@tupik/env';
import { bodyLimit, clientIp, cors, errorReporter, helmet, jwt, logger, rateLimit, requestId, timeout } from '@tupik/middleware';
import type { JwtPayload } from '@tupik/middleware';

interface User { id: string }
declare module '@tupik/core' {
  interface TupikRegister { principal: User }
}

const env = defineEnv({ JWT_SECRET: secret({ minLength: 32 }), ERRORS_DSN: url() }).parse();

const api = createModule('/api')
  .use(jwt({ secret: env.JWT_SECRET, audience: 'api', issuer: 'https://auth.example.com' }))
  .use(rateLimit({ windowMs: 60_000, limit: 300, trust: 'proxy', trustedHops: 1 }))
  .get('/me', { access: 'authenticated', handler: (ctx) => ({ id: ctx.principal.id }) });

export const app = createApp({
  authenticate: (ctx) => {
    const payload = ctx.rawStore.get('jwt') as JwtPayload | undefined; // set by jwt() after verification
    return typeof payload?.sub === 'string' ? { id: payload.sub } : null;
  },
})
  .use(requestId())
  .use(helmet())
  .use(cors({ origin: ['https://app.example.com'], credentials: true }))
  .use(clientIp({ trust: 'proxy', trustedHops: 1 }))
  .use(logger()) // one JSON line per request; redacts credentials and masks IPs by default
  .use(errorReporter({ dsn: env.ERRORS_DSN }))
  .use(bodyLimit({ maxBytes: 256 * 1024 }))
  .use(timeout({ ms: 10_000 }))
  .register(api);
```

## Reference

| Middleware | Safe use | Never |
| --- | --- | --- |
| `rateLimit({ windowMs, limit, trust \| keyGenerator, store? })` | `trust: 'cloudflare'` on Workers, `'proxy'` behind a proxy you run; `keyGenerator: getClientIp` with `clientIp()`, or per user `async (ctx) => (await ctx.getPrincipal())?.id`; a shared store with several instances (`DurableObjectRateLimitStore` or `CloudflareRateLimitStore` on Workers, `RedisRateLimitStore` of `@tupik/redis` or `PgRateLimitStore` of `@tupik/postgres` elsewhere) | trust `x-forwarded-for` without a proxy; rely on `MemoryStore` across isolates |
| `clientIp({ trust, trustedHops? })`, `getClientIp(ctx)` | one trusted client IP for `logger`, `audit`, `captcha`, `ipAllow` | read `x-forwarded-for` yourself |
| `session({ store, idleTimeoutMs?, absoluteTimeoutMs? })` | `D1SessionStore`, or `PgSessionStore` of `@tupik/postgres` or `RedisSessionStore` of `@tupik/redis` (server with `noeviction`), in production (their writes are atomic; `KVSessionStore` cannot close the logout race); `create` after login, `rotate` after privilege change | store user data you do not need; put the session id in logs; a custom store that cannot do a conditional write (`touch`) under a logout race |
| `csrf({ secret, session, origins })` | every cookie-authenticated app; register after `session` | skip it because the API "is JSON" |
| `jwt({ secret, audience?, issuer? })`, `signJwt`, `verifyJwt` | secret of 32+ bytes from env; short `expiresInSec`; `kid` map for rotation | tokens without `exp`; secrets in code |
| `apiKey({ prefix, lookup, scopes? })`, `generateApiKey`, `hashApiKey` | store only `hashApiKey(key)`; scopes per key | store or log the raw key |
| `tenant({ from, verify })`, `getTenantId(ctx)` | `verify` checks membership of `(await ctx.getPrincipal())?.id`; filter queries by the tenant id | trust the header without `verify` |
| `cors({ origin: [...], credentials? })` | explicit origin list | `'*'` with credentials (throws); reflecting any origin |
| `helmet()` | always, at app level | turn headers off without a reason |
| `bodyLimit({ maxBytes })`, `getRawBody(ctx)` | small limits on public routes | read unbounded bodies |
| `timeout({ ms })`, `getSignal(ctx)` | pass `getSignal(ctx)` to `fetch` and database calls | long work without a signal |
| `webhookSignature({ preset \| secret, header, store? })` | presets `github`, `stripe`, `asaas`; a `D1TtlStore` for dedup (a repeat that is still running gets 503 + `Retry-After`, which providers retry; a failed attempt is released) | parse the body before verifying; compare signatures with `===`; answer 200 to a repeat that is still running |
| `idempotency({ store, principal, required? })` | payments and other non-repeatable `POST`s; `principal: async (ctx) => (await ctx.getPrincipal())?.id`; `principal: false` only when sharing keys between callers is deliberate | `KVTtlStore` when races matter (use `D1TtlStore`, or `PgTtlStore` of `@tupik/postgres`); no `principal` on an authenticated route (callers would replay each other's responses; the route is tagged `idempotency-without-principal` and warns once) |
| `onceInBatch(db, { key, fingerprint, ttlMs, result }, statements)` for D1, `onceInTransaction(tx, { key, fingerprint, ttlMs }, work)` of `@tupik/postgres` | an operation that is a write to that database and must happen once: the key commits with the data; user id in `key`, hash of the body in `fingerprint` | calling an external API inside the transaction; passing a pool as `tx`; adding `idempotency` to the same route |
| `captcha({ secret, production: true })` | sign-up and public forms; fails closed | `allowMissingSecretInDev` in production |
| `audit({ sink, principal?, params? })` | trail of who touched which record (LGPD/GDPR); never logs bodies | log bodies "for audit" |
| `errorReporter({ dsn })` | Sentry-compatible, redacted before sending | send raw errors with request data |
| `logger({ redact? })` | add your own sensitive keys to `redact` | `includeHeaders: true` without need |
| `tracing({ tracer, app })`, `setTraceAttributes` | OpenTelemetry spans that respect data classes | put ids of other users or bodies in attributes |
| `cacheControl({ value })`, `etag()` | public, cacheable reads | caching authenticated responses (it forces `no-store` for them) |
| `compress({ filter? })` | large public payloads | compressing responses that mix secrets and user input (BREACH) |
| `basicAuth`, `ipAllow`, `maintenance`, `locale`, `requestId`, `timing`, `cookies` | internal tools, allow-lists, maintenance windows, i18n, tracing ids | `basicAuth` as the auth of a public product |

New middleware answers errors as RFC 9457 problems with a `code` (`TENANT_FORBIDDEN`, `CSRF_INVALID`,
`RATE_LIMITED`...). `rateLimit` tags its routes as rate limited, which is what `tupik audit` checks for writes.
