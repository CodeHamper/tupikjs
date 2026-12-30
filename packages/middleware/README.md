# @tupik/middleware

Official universal middlewares for **Tupik**: `cors`, `rateLimit`, `jwt`, `logger`, `compress`, `helmet`, `requestId`, `cookies`, `timing` and `csrf`,
plus the SaaS set: `session`, `tenant`, `clientIp`, `bodyLimit`, `timeout`, `webhookSignature`, `idempotency`, `captcha`, `apiKey`, `audit`,
`tracing`, `errorReporter`, `etag`, `cacheControl`, `edgeCache`, `locale`, `maintenance`, `basicAuth` and `ipAllow`.
Web Standards only (WebCrypto, `CompressionStream`), no `node:*` imports. Each middleware lives in its own module (`sideEffects: false`), so
bundlers keep only what you import. Cloudflare bindings (D1, KV, Durable Objects) are duck-typed: no `cloudflare:workers` import.

Documentation: [tupik.org/docs/middleware](https://tupik.org/docs/middleware/)

## Install

```bash
npm install @tupik/middleware @tupik/core
```

## Usage

```ts
import { createApp, createModule } from '@tupik/core';
import { defineEnv, secret } from '@tupik/env';
import { cookies, cors, csrf, helmet, jwt, rateLimit, signJwt, type JwtPayload } from '@tupik/middleware';

// Declared once per project: every module types `ctx.principal` with it (see `@tupik/core`).
declare module '@tupik/core' {
  interface TupikRegister {
    principal: { id: string };
  }
}

const env = defineEnv({ JWT_SECRET: secret({ minLength: 32 }), CSRF_SECRET: secret({ minLength: 32 }) }).parse();

const api = createModule('/api')
  .use(cors({ origin: ['https://app.example.com'], credentials: true })) // never '*' with credentials
  .use(rateLimit({ windowMs: 60_000, limit: 60, trust: 'cloudflare' })) // or keyGenerator
  .get('/ping', { access: 'public', handler: () => ({ pong: true }) })
  .use(jwt({ secret: env.JWT_SECRET, audience: 'api' })) // covers routes below; 32+ byte secret, exp required
  .get('/me', { access: 'authenticated', handler: (ctx) => ({ id: ctx.principal.id }) });

const app = createApp({
  authenticate: (ctx) => {
    const payload = ctx.rawStore.get('jwt') as JwtPayload | undefined; // set by jwt() after verification
    return typeof payload?.sub === 'string' ? { id: payload.sub } : null;
  },
})
  .use(helmet())
  .use(cookies())
  .use(csrf({ secret: env.CSRF_SECRET, origins: ['https://app.example.com'] }))
  .register(api);

// Tokens carry exp: sign them with a short lifetime.
const token = await signJwt({ sub: 'u1', aud: 'api' }, env.JWT_SECRET, { expiresInSec: 900 });

const response = await app.fetch(
  new Request('http://localhost/api/ping', { headers: { origin: 'https://app.example.com' } }),
);
console.log(response.headers.get('access-control-allow-origin')); // https://app.example.com
console.log(response.headers.get('x-content-type-options')); // nosniff
```

`app.use(cors())` also answers preflights for paths without an `OPTIONS` route; a module-level `cors` only runs
for that module's matched routes, so register `.options('/*path', ...)` there.

Secure by default: `rateLimit` needs `trust: 'cloudflare' | 'proxy'` or `keyGenerator`,
`jwt` requires `exp` and a secret of at least 32 bytes, `csrf` requires the same 32-byte floor and uses the
`__Host-tupik_csrf` cookie, `MemoryStore` keeps at most 100 000 keys, `cors` throws on `'*'` with credentials, and `serializeCookie` emits
`Secure; HttpOnly; SameSite=Lax` unless turned off. `Vary: *` absorbs every other name a middleware adds to `Vary`.

### `helmet` in front of `@tupik/pages`

The default `content-security-policy` (`default-src 'none'; ...`) blocks what a `@tupik/pages` page loads: its
same-origin scripts and stylesheets, and the inline blocks of the default document. Those are an inline `<style>` with
`tupik-island{display:contents}` on every page, a second one with `@view-transition{navigation:auto}` when
`viewTransitions` is on, the speculation-rules script when `prefetch` is on (unless `prefetchRules: 'header'`),
`consentGate()` and any inline `head.scripts`. To serve pages behind `helmet()`, pass a policy of your own:

```ts
import { helmet } from '@tupik/middleware';
import { INLINE_STYLE_HASHES } from '@tupik/pages';

app.use(
  helmet({
    contentSecurityPolicy: [
      "default-src 'none'",
      "script-src 'self'",
      // viewTransition only when viewTransitions is on
      `style-src 'self' ${INLINE_STYLE_HASHES.island} ${INLINE_STYLE_HASHES.viewTransition}`,
      "img-src 'self'",
      "connect-src 'self'",
      "frame-ancestors 'none'",
      "base-uri 'none'",
      "form-action 'self'", // page forms post to their own URL
    ].join('; '),
  }),
);
```

- The string replaces the whole default policy, so repeat the default directives you still want (`frame-ancestors`,
  `base-uri`). `INLINE_STYLE_HASHES.island` is `'sha256-V+zaJ1xn6x5MLpHONka0E7zlPMxYJL8PnkaNPe/fY5k='` and
  `INLINE_STYLE_HASHES.viewTransition` is `'sha256-SREix9zPMZHrSuo8zRSjb672r1gsHIh96MJuaZq6iJo='`.
- With `prefetch` on, set `prefetchRules: 'header'` or add `'inline-speculation-rules'` to `script-src`.
- `consentGate()` needs its hash in `script-src` (or a nonce your own `document` writes), and so does each inline
  `head.scripts` entry.
- `createPages` checks the inline styles and speculation rules only against the CSP in its own `headers` option. It
  does not see the headers `helmet()` adds at runtime, so a policy here that blocks them fails silently in the browser.

## Key API

| Export | Purpose |
| --- | --- |
| `cors(options?: CorsOptions): MiddlewareHandler` | CORS headers + preflight |
| `rateLimit(options: RateLimitOptions): MiddlewareHandler`, `MemoryStore` (100 000 keys by default; at the limit a new key is answered 429, see `maxEntries`), `resolveClientIp` | Fixed-window rate limiting with an explicit client key |
| `DurableObjectRateLimitStore`, `RateLimitDurableObject`, `CloudflareRateLimitStore` | Shared counters on Workers (Durable Object or the Rate Limiting binding) |
| `jwt(options: JwtOptions): MiddlewareHandler`, `signJwt`, `verifyJwt` | HS256/384/512 via WebCrypto; `exp`, `aud`, `iss`, `kid` rotation |
| `logger(options?: LoggerOptions): MiddlewareHandler` | One JSON line per request |
| `compress(options?: CompressOptions): MiddlewareHandler` | gzip/deflate via `CompressionStream` |
| `helmet(options?: HelmetOptions): MiddlewareHandler` | Security headers |
| `requestId(options?: RequestIdOptions): MiddlewareHandler` | One request id in `ctx.rawStore` + response header |
| `timing(options?: TimingOptions): MiddlewareHandler` | One `Server-Timing` entry per response, appended to an existing value |
| `cookies(): MiddlewareHandler` | Parse the `cookie` header into `ctx.rawStore.get('cookies')`; never writes `set-cookie` |
| `csrf(options: CsrfOptions): MiddlewareHandler` | Signed double-submit cookie + header check for unsafe methods; not authentication |
| `parseCookies(header: string \| null): Record<string, string>` | Decode one `cookie` header into a record without prototype: `cookies.constructor` is `undefined` (re-export of `@tupik/core`) |
| `serializeCookie(name: string, value: string, options?: CookieOptions): string` | Build a `Set-Cookie` value in a fixed attribute order (re-export of `@tupik/core`) |

### SaaS middlewares

| Export | Purpose |
| --- | --- |
| `session<TData>(options: SessionOptions): SessionMiddleware<TData>` | Opaque `__Host-` session cookie (32 random bytes), store sees only `sha256(id)`; sliding + absolute expiry; `get(ctx)` gives `create`/`update`/`rotate`/`destroy`/`revokeAll`; `revokeUser(userId)`. A request that was running when its session was destroyed cannot write it back, and a `destroy()` reaches a session that was rotated meanwhile. Pass it to `csrf({ session })` |
| `MemorySessionStore`, `D1SessionStore`, `KVSessionStore` | Session stores with a user index (`D1SessionStore.schema()` gives the migration); see [Which store to use](#which-store-to-use) |
| `tenant<TTenant>(options: TenantOptions<TTenant>): TenantMiddleware<TTenant>`, `getTenantId(ctx)` | Workspace from header (`x-workspace-id`), subdomain or function; mandatory `verify(ctx, tenantId)` |
| `clientIp(options: ClientIpOptions): MiddlewareHandler`, `getClientIp(ctx)` | One trusted client IP (same rules as `rateLimit`) for `logger`, `audit`, `captcha`, `ipAllow`, `rateLimit({ keyGenerator: getClientIp })` |
| `bodyLimit(options: BodyLimitOptions): MiddlewareHandler`, `getRawBody(ctx)` | 413 by `content-length` and by streamed bytes; body stays readable |
| `timeout(options: TimeoutOptions): MiddlewareHandler`, `getSignal(ctx)` | 503 (or 408) RFC 9457 and an `AbortSignal` aborted on expiry |
| `webhookSignature(options: WebhookSignatureOptions): MiddlewareHandler` | HMAC-SHA256 (hex/base64, `sha256=`, Stripe `t=,v1=`) or static token, constant time, timestamp window, delivery dedup (503 + `Retry-After` while the first attempt runs); presets `github`, `stripe`, `asaas` |
| `idempotency(options: IdempotencyOptions): MiddlewareHandler` | `Idempotency-Key` replay (`header` names another header, `methods` the covered methods, default `POST` and `PATCH`); 422 on a different body or query string, 409 while running or, after a crash, until `pendingTtlMs`; `principal` may be async, `principal: false` shares keys on purpose |
| `MemoryTtlStore`, `D1TtlStore`, `KVTtlStore` | TTL stores for dedup and idempotency (`add`, `setIf` and `deleteIf` are atomic in memory and D1; KV has no conditional write) |
| `onceInBatch(db, { key, fingerprint, ttlMs, result, table?, now? }, statements)`, `IdempotencyKeyReusedError` | Commits a D1 batch once per key, the key included; see [An operation once, in one transaction](#an-operation-once-in-one-transaction) |
| `captcha(options: CaptchaOptions): MiddlewareHandler` | Cloudflare Turnstile siteverify, fail closed; no secret throws unless `allowMissingSecretInDev` (never with `production: true`) |
| `apiKey<TPrincipal>(options: ApiKeyOptions<TPrincipal>): ApiKeyMiddleware<TPrincipal>`, `generateApiKey`, `hashApiKey` | Prefixed keys, only SHA-256 looked up, scopes, constant-time check |
| `audit(options: AuditOptions): MiddlewareHandler` | Access trail (principal, tenant, record ids, status, masked IP) to a sink; never the body |
| `tracing(options: TracingMiddlewareOptions): MiddlewareHandler`, `setTraceAttributes(ctx, attrs)`, `getTraceparent(ctx)` | OpenTelemetry SERVER span per request (duck-typed tracer): method, route template, status, tenant, optional salted `user.hash`; never query/body/headers; added attributes pass the redaction and the route's data classes; W3C `traceparent` |
| `errorReporter(options: ErrorReporterOptions): MiddlewareHandler` | Sentry-compatible envelope via `fetch`, redacted with `@tupik/infra`, sent with `waitUntil` when available |
| `etag(options?: EtagOptions): MiddlewareHandler` | Weak/strong ETag and 304 on `If-None-Match` |
| `cacheControl(options: CacheControlOptions): MiddlewareHandler` | Per-route value; `no-store` for authenticated requests, writes and errors |
| `edgeCache(options: EdgeCacheOptions): MiddlewareHandler` | Workers Cache API (`caches.default`) for public reads: only `GET`s of `access: 'public'` routes without authentication and without `pii`/`health`/`secret` response fields, from requests without `authorization` or `cookie`; stores 200s with `s-maxage` through `waitUntil`. Needs a custom domain or route (`*.workers.dev` stores nothing) |
| `locale<TLocale>(options: LocaleOptions<TLocale>): LocaleMiddleware<TLocale>` | Typed locale from `Accept-Language` |
| `maintenance(options: MaintenanceOptions): MiddlewareHandler` | 503 + `Retry-After`, with an `allow` rule |
| `basicAuth(options: BasicAuthOptions): MiddlewareHandler` | HTTP Basic, constant-time comparison, realm |
| `ipAllow(options: IpAllowOptions): MiddlewareHandler` | IPv4/IPv6 CIDR allowlist over `clientIp()` |

### Helpers

| Export | Purpose |
| --- | --- |
| `assertPublicHttpsUrl(input: string \| URL, options?): URL`, `isPublicHttpsUrl(input, options?): boolean`, `isBlockedIpAddress(ip: string): boolean` | Checks a URL the client chose before the server calls it; see [Calling a URL the client chose](#calling-a-url-the-client-chose) |
| `deriveHmacKey(secret: string, context: string, hash?): Promise<CryptoKey>` | One HMAC key per use of a secret; see [One secret, several uses](#one-secret-several-uses) |

### Which store to use

The session, webhook, idempotency and rate limit middlewares keep their records in a store you pass in. With more than
one instance of the app, a memory store keeps one set of records in each: use a shared one.

| Need | One process | Node.js or Bun, several instances | Cloudflare Workers |
| --- | --- | --- | --- |
| An operation that must not run twice (a charge, an order) | `onceInTransaction` | `onceInTransaction` | `onceInBatch` |
| Idempotency keys, webhook deliveries | `MemoryTtlStore` | `PgTtlStore`; `RedisTtlStore` when a repeat does no harm | `D1TtlStore` |
| Sessions with immediate logout | `MemorySessionStore` | `PgSessionStore`; `RedisSessionStore` when a failover may lose the last logouts | `D1SessionStore` |
| Rate limit | `MemoryStore` | `RedisRateLimitStore`; `PgRateLimitStore` without Redis | `DurableObjectRateLimitStore` (exact), `CloudflareRateLimitStore` (per location) |

- The `Pg*` stores and `onceInTransaction` are in [`@tupik/postgres`](../postgres), which also works on Workers through
  Hyperdrive. The `Redis*` stores are in [`@tupik/redis`](../redis).
- PostgreSQL keeps what it committed, but each rate-limited request is a write to your database. Redis is cheaper there
  and removes expired keys itself, but an eviction, a restart without persistence or a failover can lose a key: do not
  keep the idempotency keys of payments in it. For sessions it needs a server with `noeviction`.
- Memory is lost on a restart: an idempotency key too. For payments use D1 or PostgreSQL even with one process.
- `KVTtlStore` and `KVSessionStore` are eventually consistent and cannot compare and write in one step: two racing
  requests may both run, and a logout can take about a minute to reach every location. Do not use them for payments.
- There is no D1 store for rate limits: each request would be a billed write to a database that runs one query at a time.
- No store makes your handler and its key one transaction. `onceInTransaction` (PostgreSQL) and `onceInBatch` (D1) do,
  for an operation that is a write to that database.

**D1.** `schema()` returns the SQL for a migration. `D1TtlStore.schema(table, { compact: true })` returns a table that
costs half the writes, 3 rows per idempotent request (claim, response, purge) instead of 6. Use it when the stored
values are a few kilobytes at most: with larger ones reads and writes take several times longer than in the default
table. `CREATE TABLE IF NOT EXISTS` does not change a table that exists, so to move, create the compact table under a new
name, copy the rows and pass `table` to the store:

```sql
-- after D1TtlStore.schema('tupik_kv_compact', { compact: true })
INSERT INTO tupik_kv_compact (key, expires_at, value) SELECT key, expires_at, value FROM tupik_kv;
```

A key written to the old table between the copy and the deploy is not seen by the new version, so its retry runs the
handler again: move at a quiet time, or start using the new table for one route at a time.

Expired rows are never read, but they stay until `purgeExpired(context?, { batch })` runs. It deletes 1000 rows per
statement until none is left; call it from a Cron Trigger with `purgeExpired({ env })`.

### An operation once, in one transaction

`idempotency` with `D1TtlStore` writes the key, runs the handler and writes the response: a crash in between leaves the key
pending. When the operation is a set of D1 writes, `onceInBatch` commits the key and the writes together, in one
`batch()`:

```ts
import { onceInBatch } from '@tupik/middleware';
import type { D1BatchDatabaseLike } from '@tupik/middleware';

export async function pay(db: D1BatchDatabaseLike, userId: string, key: string, body: { cents: number; hash: string }) {
  const id = crypto.randomUUID(); // made here: the result is stored before the statements run
  return onceInBatch(db, { key: `pay:${userId}:${key}`, fingerprint: body.hash, ttlMs: 24 * 60 * 60_000, result: { id } }, [
    db.prepare('INSERT INTO charges (id, user_id, cents) VALUES (?1, ?2, ?3)').bind(id, userId, body.cents),
    db.prepare('UPDATE accounts SET balance = balance - ?1 WHERE user_id = ?2').bind(body.cents, userId),
  ]); // { replayed: false, result }, then { replayed: true, result } for each repeat
}
```

- **A statement that changes no row does not undo the batch.** Above, a user without an account is charged and nothing is
  debited. Put what must hold in the tables: `CHECK (balance >= 0)`, `UNIQUE`, a foreign key. Those errors undo the
  whole batch and leave the key free.
- The statements are fixed before the batch runs: a write cannot depend on a read made inside it.
- The same key with another `fingerprint` throws `IdempotencyKeyReusedError` (`code: 'IDEMPOTENCY_KEY_REUSED'`).
- After an error without an answer (a timeout, a lost connection), call it again with the same key: it replays when the
  batch was committed and runs when it was not.
- Put the user and the operation in `key`. `result` is stored as JSON.
- Pass the binding itself, not a session of `withSession()` that may read from a replica.
- The keys go to a table of `D1TtlStore` (`table`, default `tupik_kv`), apart from the entries of the store, and its
  `purgeExpired()` removes them. Do not put `idempotency` on the same route.

A call to a payment provider is not a D1 write, and no batch undoes it: pass the key on to the provider.

### Store contracts

A custom store implements the methods below (a sketch of the signatures, not a program):

```text
SessionStore
  get(key, ctx?)                    live record, or undefined when absent or expired
  set(key, record, ctx?)            create or replace
  delete(key, ctx?)
  destroy?(key, record, ctx?)       optional; delete key and the record a rotation moved that session to
  deleteByUser(userId, ctx?)        how many sessions were removed (the revocation index)
  touch?(key, record, ctx?)         optional; replace a live record, never create one
  extend?(key, expiresAt, ctx?)     optional; move the expiry of a live record, nothing else
  rotate?(key, newKey, ctx?)        optional; move a live record to newKey in one step and return it

TtlStore
  get(key, ctx?)                    live value, or undefined
  add(key, value, ttlMs, ctx?)      store only when absent or expired; true when stored; should be atomic
  set(key, value, ttlMs, ctx?)
  delete(key, ctx?)
  setIf?(key, expected, value, ttlMs, ctx?)   optional; set only over a live value equal to expected
  deleteIf?(key, expected, ctx?)              optional; delete only a live value equal to expected

RateLimitStore
  get(key, ctx?)                    current window { count, resetAt }, or undefined; never counts
  increment(key, windowMs, ctx?)    count one hit and return the window with it; must be atomic
  now?()                            store clock (epoch ms) for ratelimit-reset
```

**`increment` of a rate limit store.** It counts the hit and returns the window with that hit included, in one atomic
step. When no window is active it opens one that ends `windowMs` later, and the hit that opens it counts as 1.
Concurrent hits on one key each get a different count (together, every number from 1 to their total) and the same
`resetAt`, also when they arrive just as a window ends. A store shared by several processes must not read with `get`
and then write: two requests that read the same entry lose a hit, and at the end of a window both open a new one, so
more requests than `limit` get through. Use the atomic primitive of the backend (`INCR` with `PEXPIRE` in one Lua
script, `INSERT ... ON CONFLICT DO UPDATE ... RETURNING`, a Durable Object, which handles one request at a time), or a
compare-and-set on `resetAt` that retries when another hit opened the window first. `rateLimitStoreContract` of
[`@tupik/testing`](../testing) runs these concurrent cases against a store.

Session keys are `sha256(id)`: the middleware never hands a raw session id to a store.

**`touch` (optional).** It replaces the record of `key` only when that key holds a live record, returns whether it did,
and never creates a record. The middleware uses it for `update()`, so a request that loaded a session before a logout or
`revokeAll()` cannot bring it back. `update()` on a destroyed session drops the
write; `rotate()` then issues no session. Neither touches the cookie, which may already be that of a new sign-in. A store without `touch` keeps working: the middleware
reads with `get` and then writes with `set`, which leaves a short window where a logout from another request can be
overwritten.

**`extend` (optional).** It moves `expiresAt` of a live record, keeps the rest as it is in the store and returns whether
there was one; `get` answers the new `expiresAt` afterwards. The sliding renewal uses it at the end of a request, so it
does not undo an `update()` that another request made meanwhile. In a store without it the middleware reads the current
record and writes it back with the new expiry: an `update()` between those two calls is lost.

**`rotate` (optional).** It moves the live record of `key` to `newKey` as it is in the store and returns it, or returns
`undefined` when there is none. It must be one atomic step; otherwise leave it out. `rotate()` of the session uses it: an
`update()` of another request moves along or is refused (its handle has no session after that), a `revokeAll()` at the
same time leaves no session, and of two rotations one wins. Without it the middleware copies the record and deletes the
old one, and a write that lands between those calls is lost.

**`destroy` (optional).** It ends the session that `record` was loaded from: it deletes `key` and, when another request
rotated that session meanwhile, the record at its new key. That one has the same `userId` and the same `lineage`, a random
value that `create()` puts in the record and that updates and rotations keep. Look for it in the user index, never with a
scan, and in one atomic step when the backend can. `destroy()` of the session uses it, and so does `create()` for the
session it replaces. Without it the middleware calls `delete(key)`, and a session rotated meanwhile stays alive.

Where `destroy`, `touch`, `extend` and `rotate` are implemented:

- `MemorySessionStore`, `D1SessionStore` and `PgSessionStore` (one conditional statement each), `RedisSessionStore` (one
  script each): atomic.
- `KVSessionStore`: not atomic. KV has no compare-and-set, and a delete can take about a minute to be seen in every
  location. A request that started before a logout can still write the session back. The window is one KV round trip
  per write, not the whole request. Use `D1SessionStore` when a logout must always win.
  It has no `rotate`. `destroy` lists the sessions of the user and reads each one, and misses a rotated one that its
  location has not seen yet.
- After a rotation the old id is dead, in any store: an `update()` from a request that still carries it does nothing to
  the new session. A `destroy()` from a request that loaded the session before the rotation ends the new one too.
- That `destroy()` goes by the user index. It reaches only the old id when the session has no `userId`, when it was
  created before `lineage` existed, or when the store has no `destroy`. `revokeAll()` and `revokeUser()` need only the
  `userId`.
- Two `update()` calls at once: the last one wins. `update()` replaces the data, it does not merge it.

### Webhook deliveries and idempotency keys

With `webhookSignature({ store })`, the first attempt of a delivery id holds the id as pending for `pendingTtlMs`
(default 5 minutes; keep it above the longest run of the handler):

- A repeat while the first attempt runs answers `503` with `Retry-After: 5`. Providers retry on 5xx, while a 4xx can end
  the delivery for good, so the answer is a 5xx and not a 409.
- After a success, a repeat answers `200 { "duplicate": true }` for `dedupeTtlMs` (24 hours by default), without running
  the handler.
- A failed first attempt (a throw, or a 4xx or 5xx answer) releases the id, so the provider's retry runs the handler.
- A first attempt that crashed releases the id once `pendingTtlMs` has passed. Entries written by earlier versions count
  as done.

With `idempotency({ store })`, the first request with a key holds it while the handler runs, and its response is
replayed for `ttlMs` (24 hours by default):

- A retry while the key is held answers `409 IDEMPOTENCY_IN_PROGRESS`. The client should wait and send the same key
  again: it gets the stored response, or runs the handler if the first attempt failed.
- A throw or a 5xx releases the key, so the retry runs the handler.
- The replay has the status, the headers and the body of the first response, plus `idempotent-replayed: true`. It leaves out
  `set-cookie`, `date`, and `ratelimit` and `ratelimit-*`, which describe the request that got them. Register `rateLimit`
  before `idempotency`: it counts the replay too, and the replay gets its current values. Over the limit, a repeat of a finished request gets 429 like any
  other: the client should wait and send the same key, never a new one. Registered after, it does not
  see replays, they carry no `ratelimit-*`, and its own 429 is stored and replayed like any answer below 500.
- If the process dies inside the handler (a deploy, no memory left, a Workers time limit), nothing releases the key.
  Retries answer 409 until `pendingTtlMs`, which is `ttlMs` unless you set it. The 409 is the safe side: nobody knows
  whether the charge went through. With a shorter `pendingTtlMs` the retry runs the handler again sooner, so use one
  only when the handler can repeat or checks what the first attempt did (a unique constraint, the id at the provider).
- `pendingTtlMs` must be above the longest run of the handler. Past it, a retry runs next to an attempt that is still
  working. No store prevents that.

**Who owns the entry.** Each attempt of `idempotency` and `webhookSignature` stores a random id with its pending entry
and finishes only that entry. An attempt that comes back after its entry expired still answers its own client, but it
does not replace or release what a newer attempt stored. If nobody took the key, its response is stored. (A webhook
delivery that succeeded late is always marked as done.)

The check and the write are one step in stores with `setIf` and `deleteIf`. `expected` is the value given to `add`,
compared as JSON: in SQL, one more `AND value = ?`; in Redis, a script that compares before `SET` or `DEL`. In a store
without them (`KVTtlStore`, or a custom store written before they existed) the middleware reads, compares and then
writes, so an attempt can still overwrite another one between the two calls.

`@tupik/testing` has a contract suite for each interface, to run against a store of your own: `ttlStoreContract`,
`sessionStoreContract` and `rateLimitStoreContract`.

**When the store fails.** `idempotency` and `webhookSignature` try a store call that threw again: `storeRetries` more
times (default 2), after `storeRetryDelayMs` (default 50, doubled each time).

- Before the handler: when every try fails, the request answers `500` and nothing ran. A call that wrote the entry and
  lost its answer does not block the key: the retry recognizes the entry of its own attempt.
- After the handler: the client gets the response of the handler (or its error) even when the outcome cannot be stored,
  and `onStoreError(error, { operation })` receives the error (default `console.error`). `operation` is `'complete'` or
  `'release'`.
- In that last case the key stays pending. Repeats answer `409` (`503` for a webhook) until `pendingTtlMs`, and a repeat
  after that runs the handler again, because no record says that it succeeded. Alert on `onStoreError`.

```ts
idempotency({ store, principal, onStoreError: (error, { operation }) => log.error('idempotency store', { operation, error }) });
```

`idempotency()` without `principal` shares its keys between all callers: a second caller who sends the same key and
body gets the first caller's response. That is the documented behaviour, and it is safe only when the same key means
the same operation for every caller. Otherwise pass `principal`, or `principal: false` to say that the sharing is
deliberate. Routes behind an `idempotency()` without `principal` carry the route tag `idempotency-without-principal`
(`IDEMPOTENCY_WITHOUT_PRINCIPAL_TAG`), and an authenticated route logs one `console.warn` per route at the first request
that uses a key. Nothing is required in 1.x. A future major will require `principal` or `principal: false`.

### Keying on the caller

`access` runs after the middleware, but a middleware can still key on the caller: `await ctx.getPrincipal()` runs the
app's `authenticate` on demand, once per request, and `access` reuses the result. `rateLimit({ keyGenerator })`,
`idempotency({ principal })` and `tenant({ verify })` all accept async functions:

```ts
const workspaces = tenant({
  from: 'header',
  verify: async (ctx, workspaceId) => {
    const user = await ctx.getPrincipal();
    return user === null ? undefined : findMembership(user.id, workspaceId); // undefined: 403 TENANT_FORBIDDEN
  },
});

const api = createModule('/api')
  .use(rateLimit({ windowMs: 60_000, limit: 30, keyGenerator: async (ctx) => (await ctx.getPrincipal())?.id }))
  .use(idempotency({ store: new MemoryTtlStore(), principal: async (ctx) => (await ctx.getPrincipal())?.id }))
  .use(workspaces)
  .post('/orders', { access: 'authenticated', handler: (ctx) => ctx.status(201).json({ by: ctx.principal.id }) });
```

Anonymous requests get no key from these functions: `rateLimit` then follows `onMissingKey` (`'allow'` by default, which
lets them through uncounted; `'reject'` answers 400 `CLIENT_KEY_MISSING`), and `idempotency` keys them without a principal.

### Client IP behind proxies

`clientIp` and `rateLimit` read one header, the one `trust` names, and give no IP when it does not hold one:

| Request, with `trust: 'proxy'` | `trustedHops: 1` | `trustedHops: 2` |
| --- | --- | --- |
| `x-forwarded-for: <forged>, 203.0.113.7` | `203.0.113.7` | the forged entry: see below |
| `x-forwarded-for: <forged>, 203.0.113.7, 10.0.0.1` | `10.0.0.1` | `203.0.113.7` |
| `x-forwarded-for: 203.0.113.7` | `203.0.113.7` | none: fewer entries than hops |
| `x-forwarded-for: 203.0.113.7:51234` | `203.0.113.7` | none |
| `x-forwarded-for: unknown`, or only `x-real-ip` | none | none |

- `trustedHops` must be the exact number of proxies of yours, on every path to the app. If some requests skip a proxy, the
  client writes the entry that is read. Close the direct path to the app first; the header cannot prove it was not used.
- `trustedHops` that is not an integer `>= 1` (`0`, a negative, `NaN`, `'2'`) throws when the middleware is created, and so
  does `trustedHops` with `trust: 'cloudflare'`.
- An entry that is not an IPv4 or IPv6 address counts as no IP. The entry next to it, `x-real-ip` and `forwarded` are
  never used instead.
- The port some proxies add and an IPv6 zone (`%eth0`) are dropped, and an IPv4-mapped address (`::ffff:203.0.113.7`)
  becomes its IPv4. An IPv6 address with a port needs brackets (`[2001:db8::1]:443`): without them the port cannot be told
  from the address. Other spellings of one IPv6 address (`2001:0db8::1`) are not unified.
- Without an IP, `ipAllow` answers 403 and `rateLimit` follows `onMissingKey`: with the default `'allow'`, a request whose
  entry is `unknown` is **not counted**. Use `'reject'` on login routes.

### Rate limiting login and signup

The default `onMissingKey: 'allow'` is kept for compatibility, but it means a request whose key does not resolve is
never counted. On routes that guess credentials, either key by client IP (`trust` always yields one behind a proxy
that sets it) and refuse the keyless ones:

```ts
import { createModule } from '@tupik/core';
import { MemoryStore, rateLimit } from '@tupik/middleware';

// One store per process; `trust: 'proxy', trustedHops: 1` means one proxy of yours sets x-forwarded-for.
const loginLimit = rateLimit({
  windowMs: 15 * 60_000,
  limit: 10,
  store: new MemoryStore(),
  trust: 'proxy',
  trustedHops: 1,
  onMissingKey: 'reject', // 400 CLIENT_KEY_MISSING instead of an uncounted attempt
});

const auth = createModule('/auth').use(loginLimit).post('/login', { access: 'public', handler: (ctx) => signIn(ctx) });
```

Behind Cloudflare alone, use `trust: 'cloudflare'` instead. A `MemoryStore` counts per process: with several instances
or on Workers use a shared store (`RedisRateLimitStore` of `@tupik/redis`, `PgRateLimitStore` of `@tupik/postgres`, `DurableObjectRateLimitStore`,
`CloudflareRateLimitStore`).

### Calling a URL the client chose

A webhook, an import or a proxy makes the server call an address that came in the request (SSRF). `assertPublicHttpsUrl`
checks it at run time, next to the `tupik/no-ssrf` rule of `@tupik/lint`, which finds the calls that were left unchecked:

```ts
import { assertPublicHttpsUrl } from '@tupik/middleware';

const target = assertPublicHttpsUrl(ctx.body.webhook); // TypeError when refused
const response = await fetch(target, { method: 'POST', body, redirect: 'manual' });
```

It accepts `https:` only, without a user name or password, and refuses `localhost`, `*.localhost` and IP literals that
`isBlockedIpAddress` blocks:

- IPv4 `0.0.0.0/8`, `10.0.0.0/8`, `100.64.0.0/10`, `127.0.0.0/8`, `169.254.0.0/16`, `172.16.0.0/12`, `192.0.0.0/24`,
  `192.0.2.0/24`, `192.88.99.0/24`, `192.168.0.0/16`, `198.18.0.0/15`, `198.51.100.0/24`, `203.0.113.0/24`, `224.0.0.0`
  and above.
- IPv6 outside `2000::/3`, the global unicast block: `::1`, `fc00::/7`, `fe80::/10`, `fec0::/10`, `ff00::/8`,
  `64:ff9b:1::/48` and the rest. Inside it, `2001::/23` (Teredo included), `2001:db8::/32`, `2002::/16` (6to4) and
  `3fff::/20`. Two forms are judged by the IPv4 they carry: IPv4-mapped (`::ffff:127.0.0.1`, `::ffff:7f00:1`) and NAT64
  (`64:ff9b::/96`).
- Other spellings of an IPv4 (`https://2130706433/`, `https://0x7f000001/`, `https://127.1/`), which the URL parser
  turns into `127.0.0.1`.

`isPublicHttpsUrl` gives the same answer as a boolean. With `{ allowedHosts: ['hooks.example.com'] }` the host must also be
in the list (exact names, an IPv6 address in brackets); a local or private host in the list is still refused. Prefer it when you know the hosts.

**What it does not cover.** The check reads the text of the URL and does no DNS lookup:

- A public name can resolve to a private address, always or only at the second lookup (DNS rebinding), and an internal
  name such as `metadata.google.internal` is not an IP literal. Use `allowedHosts`, or resolve the name, check every address
  with `isBlockedIpAddress` and connect to the address you checked. Blocking private ranges at the network egress covers both.
- A public host can answer `302` to an internal one. Keep `redirect: 'manual'` and check each hop before following it:
  `assertPublicHttpsUrl(new URL(location, target))`.

### One secret, several uses

`jwt` and `csrf` use the secret as the HMAC key, so the same string in both gives the same key. Prefer one secret per use.
When they have to share one, give each a `keyContext`: the key is then derived from the secret and that label
(HKDF-SHA-256), and what one signs never verifies in the other.

```ts
const token = await signJwt({ sub: 'u1' }, env.APP_SECRET, { expiresInSec: 900, keyContext: 'access-token' });

app.use(csrf({ secret: env.APP_SECRET, keyContext: 'csrf' }));
api.use(jwt({ secret: env.APP_SECRET, keyContext: 'access-token' })); // the same value signJwt used
```

`keyContext` is off by default and tokens already issued keep working. Turning it on, or changing it, has the effect of a
new secret: JWTs signed before are refused (their users sign in again) and CSRF cookies are replaced on the next safe
request. The label is not a secret; an empty one throws. For your own signatures (download links, unsubscribe tokens),
`deriveHmacKey(secret, 'download-link')` returns the `CryptoKey`.

### Numeric options

Numeric options are checked when the middleware is created: `NaN`, `Infinity` or a value out of range throws a
`RangeError` (or `TypeError`, as before, for `rateLimit`) naming the option. This covers `rateLimit` (`windowMs`,
`limit`), `MemoryStore` (`sweepIntervalMs`, `maxEntries`), `cors` (`maxAge`), `compress` (`threshold`), `jwt`
(`clockToleranceSec`, `signJwt` `expiresInSec`), `idempotency` (`ttlMs`, `pendingTtlMs`, `maxBytes`), `webhookSignature`
(`toleranceSec`, `dedupeTtlMs`, `pendingTtlMs`, `maxBytes`), both of them (`storeRetries`, `storeRetryDelayMs`) and `captcha` (`timeoutMs`).

### Early answers and headers

By default the core refuses a request before any middleware runs when a path parameter is malformed (400), the body is
over the app's `bodyLimit` (413), is not JSON on a route with a body schema (415) or is invalid JSON (400), or the
query, params, headers or body fail their schema (400). Those answers carry no header set by middlewares (CSP, CORS,
`requestId`, `Vary`), no line in `logger` and no hit in `rateLimit`. `createApp({ middlewareFirst: true })` runs the app
middleware (`app.use`) before those steps, so they pass through it; see "Request order" in the `@tupik/core` README for
what a middleware can read then. Module middleware keeps its place.

Errors are RFC 9457 (`application/problem+json` with a `code` member), except in `rateLimit`, `jwt` and `csrf`, which
answer `{ code, message }` unless the app sets `errorFormat: 'problem'`.

Public option types: `CorsOptions`, `RateLimitOptions`, `JwtOptions`, `LoggerOptions`,
`CompressOptions`, `HelmetOptions`, `RequestIdOptions`, `TimingOptions`, `CsrfOptions`,
`CookieOptions` and one `<Name>Options` per SaaS middleware (`TracingMiddlewareOptions` for `tracing`).

The redaction rules (`DEFAULT_REDACT_KEYS`, `maskIp`, `createRedactor`) come from `@tupik/infra` and are inlined at build
time: the published package still depends only on `@tupik/core`. On top of them, `logger({ includeHeaders: true })` and
`errorReporter` redact every request header whose name contains `auth`, `token`, `secret`, `signature`, `passw`,
`session`, `api-key` (or `apikey`), `cookie`, `csrf` or `xsrf` (webhook tokens such as `asaas-access-token`, `x-hub-signature-256`).

## License

MIT
