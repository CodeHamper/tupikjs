# @tupik/middleware

Official universal middlewares for **Tupik**: `cors`, `rateLimit`, `jwt`, `logger`, `compress`, `helmet`, `requestId`, `cookies`, `timing` and `csrf`,
plus the SaaS set: `session`, `tenant`, `clientIp`, `bodyLimit`, `timeout`, `webhookSignature`, `idempotency`, `captcha`, `apiKey`, `audit`,
`errorReporter`, `etag`, `cacheControl`, `edgeCache`, `locale`, `maintenance`, `basicAuth` and `ipAllow`.
Web Standards only (WebCrypto, `CompressionStream`), no `node:*` imports. Each middleware lives in its own module (`sideEffects: false`), so
bundlers keep only what you import. Cloudflare bindings (D1, KV, Durable Objects) are duck-typed: no `cloudflare:workers` import.

## Install

```bash
npm install @tupik/middleware @tupik/core
```

## Usage

```ts
import { createApp, createModule } from '@tupik/core';
import { defineEnv, secret } from '@tupik/env';
import { cookies, cors, csrf, helmet, jwt, rateLimit, signJwt, type JwtPayload } from '@tupik/middleware';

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

Secure by default (0.x breaking changes): `rateLimit` needs `trust: 'cloudflare' | 'proxy'` or `keyGenerator`,
`jwt` requires `exp` and a secret of at least 32 bytes, `csrf` uses the `__Host-tupik_csrf` cookie, `cors` throws on
`'*'` with credentials, and `serializeCookie` emits `Secure; HttpOnly; SameSite=Lax` unless turned off.

## Key API

| Export | Purpose |
| --- | --- |
| `cors(options?: CorsOptions): MiddlewareHandler` | CORS headers + preflight |
| `rateLimit(options: RateLimitOptions): MiddlewareHandler`, `MemoryStore`, `resolveClientIp` | Fixed-window rate limiting with an explicit client key |
| `DurableObjectRateLimitStore`, `RateLimitDurableObject`, `CloudflareRateLimitStore` | Shared counters on Workers (Durable Object or the Rate Limiting binding) |
| `jwt(options: JwtOptions): MiddlewareHandler`, `signJwt`, `verifyJwt` | HS256/384/512 via WebCrypto; `exp`, `aud`, `iss`, `kid` rotation |
| `logger(options?: LoggerOptions): MiddlewareHandler` | One JSON line per request |
| `compress(options?: CompressOptions): MiddlewareHandler` | gzip/deflate via `CompressionStream` |
| `helmet(options?: HelmetOptions): MiddlewareHandler` | Security headers |
| `requestId(options?: RequestIdOptions): MiddlewareHandler` | One request id in `ctx.rawStore` + response header |
| `timing(options?: TimingOptions): MiddlewareHandler` | One `Server-Timing` entry per response, appended to an existing value |
| `cookies(): MiddlewareHandler` | Parse the `cookie` header into `ctx.rawStore.get('cookies')`; never writes `set-cookie` |
| `csrf(options: CsrfOptions): MiddlewareHandler` | Signed double-submit cookie + header check for unsafe methods; not authentication |
| `parseCookies(header: string \| null): Record<string, string>` | Decode one `cookie` header into a record (re-export of `@tupik/core`) |
| `serializeCookie(name: string, value: string, options?: CookieOptions): string` | Build a `Set-Cookie` value in a fixed attribute order (re-export of `@tupik/core`) |

### SaaS middlewares

| Export | Purpose |
| --- | --- |
| `session<TData>(options: SessionOptions): SessionMiddleware<TData>` | Opaque `__Host-` session cookie (32 random bytes), store sees only `sha256(id)`; sliding + absolute expiry; `get(ctx)` gives `create`/`update`/`rotate`/`destroy`/`revokeAll`; `revokeUser(userId)`. Pass it to `csrf({ session })` |
| `MemorySessionStore`, `D1SessionStore`, `KVSessionStore` | Session stores with a user index (`D1SessionStore.schema()` gives the migration) |
| `tenant<TTenant>(options: TenantOptions<TTenant>): TenantMiddleware<TTenant>`, `getTenantId(ctx)` | Workspace from header (`x-workspace-id`), subdomain or function; mandatory `verify(ctx, tenantId)` |
| `clientIp(options: ClientIpOptions): MiddlewareHandler`, `getClientIp(ctx)` | One trusted client IP (same rules as `rateLimit`) for `logger`, `audit`, `captcha`, `ipAllow`, `rateLimit({ keyGenerator: getClientIp })` |
| `bodyLimit(options: BodyLimitOptions): MiddlewareHandler`, `getRawBody(ctx)` | 413 by `content-length` and by streamed bytes; body stays readable |
| `timeout(options: TimeoutOptions): MiddlewareHandler`, `getSignal(ctx)` | 503 (or 408) RFC 9457 and an `AbortSignal` aborted on expiry |
| `webhookSignature(options: WebhookSignatureOptions): MiddlewareHandler` | HMAC-SHA256 (hex/base64, `sha256=`, Stripe `t=,v1=`) or static token, constant time, timestamp window, delivery dedup; presets `github`, `stripe`, `asaas` |
| `idempotency(options: IdempotencyOptions): MiddlewareHandler` | `Idempotency-Key` replay; 422 on a different body, 409 while running; `principal` may be async |
| `MemoryTtlStore`, `D1TtlStore`, `KVTtlStore` | TTL stores for dedup and idempotency (`add` is atomic in memory and D1) |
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

Anonymous requests get no key from these functions: `rateLimit` then follows `onMissingKey` (`'allow'` by default,
`'reject'` answers 400), and `idempotency` keys them without a principal.

New middlewares answer errors as RFC 9457 (`application/problem+json` with a `code` member).

Public option types: `CorsOptions`, `RateLimitOptions`, `JwtOptions`, `LoggerOptions`,
`CompressOptions`, `HelmetOptions`, `RequestIdOptions`, `TimingOptions`, `CsrfOptions`,
`CookieOptions` and one `<Name>Options` per SaaS middleware.

The redaction rules (`DEFAULT_REDACT_KEYS`, `maskIp`, `createRedactor`) come from `@tupik/infra` and are inlined at build
time: the published package still depends only on `@tupik/core`.

## License

MIT
