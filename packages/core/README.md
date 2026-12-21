# @tupik/core

Zero-dependency core of **Tupik**, a multi-runtime TypeScript web framework: Radix Tree router,
fluent modules (no decorators, no reflection), middleware pipeline and an app engine built on
Web Standards (`Request`/`Response`). It never imports `node:*`, so the same app runs on Node.js,
Bun and Cloudflare Workers through a driver package. Deno (2.9.6) and Fastly Compute (Viceroy 0.23.0, `@fastly/js-compute` 4.3.0) are verified through `@tupik/edge`.

Documentation: [tupik.org/docs/router](https://tupik.org/docs/router/)

## Install

```bash
npm install @tupik/core
```

Requires an ESM project (`"type": "module"`), Node.js 22.12 or later (or Bun, or Cloudflare Workers) and TypeScript 5.4+.

## Usage

```ts
import { createApp, createModule } from '@tupik/core';

const users = createModule('/users')
  .get('/:id', { access: 'public', handler: (ctx) => ({ id: ctx.params.id }) })
  .post('/', { access: 'authenticated', handler: (ctx) => ctx.status(201).json({ by: ctx.principal.id }) });

const app = createApp({ authenticate: (ctx) => findUser(ctx.req.headers.get('authorization')) ?? null }).register(users);

// `app.fetch` is the universal port: drivers, tests and edge runtimes all call it.
const response = await app.fetch(new Request('http://localhost/users/42'));
console.log(response.status, await response.json()); // 200 { id: '42' }
```

## Key API

| Export | Purpose |
| --- | --- |
| `createModule(prefix?, { access }?)` | Fluent route builder: `get`/`post`/`put`/`patch`/`delete`/`head`/`options`/`route`, `use(middleware)`, `access(rule)` |
| `createApp(options?)` | App engine: `register(...modules)` (all or nothing: a refused route registers none of the call), `use(middleware)`, `fetch(request, env?, ctx?)`, `matches(request)` (true when a route answers the method and path, for adapters that pass unmatched requests on), `routes`; options `authenticate`, `response`, `schemaConverter`, `middlewareFirst`, `errorFormat`, `dev`. `start()` and `stop()` run the `onStartup` and `onShutdown` hooks (`serve` of `@tupik/node` calls them) |
| `defineErrors`, `classify`, `inspectRoutes`, `withTags` | Typed error catalog (`ctx.fail`), data classes (`pii`/`health`/`secret`), route metadata |
| `schemaDataClasses`, `routeDataClasses` | Class paths of a schema or a route, for loggers, error reporters and audits |
| `RadixRouter` | Standalone router: `insert`, `match`, zero-allocation `matchInto(method, path, state)` |
| `HttpError`, `isHttpError` | Expected HTTP failure: `new HttpError(message, { status?, code?, headers?, details? })` answers a JSON body with `toResponse()`. `status` is an integer from 200 to 599 that may carry a body (not 204, 205 or 304); any other value throws a `RangeError` |
| `readLimitedBytes(stream, limit)` | Reads a body stream to its end, as bytes. Above `limit` bytes it cancels the stream and throws `HttpError` 413; a stream error cancels the stream and rejects. Use it to cap a body the handler reads itself |
| `InferSchemaOutput`, `StandardSchemaV1`, `RouteSchema` | Types for the Standard Schema v1 contract (`schema: { body, query, params, headers, response }`) |

Every route declares `access` (`'public'`, `'authenticated'`, a policy or `{ auth, check, owner }`); without it
the route does not compile and `register` throws. Handlers may return a `Response`, an object (JSON), a string,
or use `ctx.json`/`ctx.text`/`ctx.html`/`ctx.status`/`ctx.header`/`ctx.redirect`/`ctx.setCookie`/`ctx.fail`.

Without a `params` schema, `ctx.params` is a `Record<string, string>` read from the path, not typed from it: under
`noUncheckedIndexedAccess`, `ctx.params.id` is `string | undefined`. Declare
`schema: { params: s.object({ id: s.string() }) }` (the builders of `@tupik/schema/builders`, or any Standard Schema v1
such as Zod or Valibot) to get a validated `string`.

## Request order

1. Path parameters are decoded (400 `INVALID_PARAM`), then `onRequest` hooks run: app, then module.
2. The body is read (413, 415, 400 for invalid JSON) and the input validated against the schemas (400).
3. `preHandler` hooks: app, then module.
4. App middleware (`app.use`), then module middleware.
5. `access`: `authenticate` (401), `check` (403), `owner` (404).
6. Handler, response shaping, `onSend` hooks: module, then app.

A request refused in steps 1 and 2 therefore runs **no middleware**: its answer has no CORS header, no log line and
does not count against a rate limit. That covers invalid query, params, headers and body, a wrong media type and a
malformed path parameter, not only the 413. `createApp({ middlewareFirst: true })` moves the app middleware to right
after the `onRequest` hooks, around everything else, so those answers pass through it:

```ts
const app = createApp({ middlewareFirst: true })
  .use(cors({ origin: 'https://app.example' }))
  .use(logger())
  .use(rateLimit({ windowMs: 60_000, limit: 100, trust: 'cloudflare' }));
```

With the option on, app middleware sees the raw `ctx.query` and `ctx.headers`, `ctx.params` is empty when a parameter
is malformed, and `ctx.body` is not read yet (`undefined`): a middleware that needs the body reads it from `ctx.req`,
or goes in a module, where the order does not change. The default stays off, because the order is part of the contract.

## Lifecycle

`onStartup` hooks (app, then modules) and `onShutdown` hooks (in reverse) run through `app.start()` and `app.stop()`.

| Runtime | Who calls them |
| --- | --- |
| `@tupik/node` `serve` | the driver: `start` before listening, `stop` after the drain on `SIGTERM`/`SIGINT` |
| `@tupik/bun`, `@tupik/uws` | you: `await app.start()` before serving, `await app.stop()` after closing the server |
| Workers and other edge runtimes | nobody: there is no shutdown event; open resources per request or lazily |

Concurrent `start()` calls share one run, and a failed start can be retried. `stop()` runs every hook even when one
fails; one failure rejects as it is, several as an `AggregateError`.

## Error format

| Error | Default body |
| --- | --- |
| Validation (`VALIDATION_ERROR`), `access` (`UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`), `ctx.fail` | RFC 9457 `application/problem+json` with `code` |
| Unknown route, wrong method, 413, 415, invalid JSON, malformed parameter, `HttpError`, 500 | `application/json`: `{ code, message }` |

`createApp({ errorFormat: 'problem' })` uses `application/problem+json` for all of them: `{ status, title, code }`, plus
`details` of an `HttpError`. The drivers (`@tupik/node`, `@tupik/uws`) and the middleware that answer `{ code, message }`
(`rateLimit`, `jwt`, `csrf`) follow it. `code` is the same in both formats: branch on it. The default does not change
in 1.x, so existing clients keep working.

## Security notes

- Path params are percent-decoded, but `%2F`, `%5C` and `%00` stay encoded (in single params and in the wildcard),
  so `..%2F..%2Fetc` never becomes `../../etc`. `rawParam` on a `MatchState` gives the capture as received.
- After validation, `ctx.headers` and `ctx.query` hold the validated values merged over the raw record, so later
  middleware still reads undeclared keys (`authorization`).
- `bodyLimit` (default 1 MiB, 413) covers JSON bodies only. A handler that reads another body (`ctx.req.text()`,
  `arrayBuffer()`, a stream) reads it unbounded and must cap the size itself.
- `ctx.redirect` accepts any absolute http(s) URL: never pass user input (`?next=`) without checking it against an
  allowlist (open redirect).
- Failure responses (`HttpError`, `ctx.fail`, 500) keep the headers set on `ctx` (CORS, `vary`) but drop
  `set-cookie` and the headers that describe a body (`content-encoding`, `content-length`...). `new HttpError` with a
  status a JSON body cannot carry (not an integer from 200 to 599, or 204, 205, 304) throws a `RangeError`; thrown from
  a handler, it answers a logged 500.
- An unhandled error is logged with the method and the concrete path, which may carry tokens or personal data
  (`/reset/:token`). Register an `onError` hook to control what is logged: a registered hook owns the log (the default
  log runs only when none is registered), and a hook that throws is always logged.
- `onError` hooks always receive an `Error`. A thrown string, object or `null` arrives wrapped, with the value in
  `error.cause` and a message that names only its `typeof` (`thrown string`), so a log of the message never
  prints the value.

## Data classes

`classify` marks how sensitive a field is. The class lives on the field schema, not on the object, so every schema
built from it keeps it: an array, a spread of the entries, `.optional()`, nesting and unions with the builders of
`@tupik/schema/builders`; `z.array(User)`, `.extend()`, `.pick()`, `.omit()`, `.partial()`, intersections and pipes
with Zod 4 and Valibot. A JSON Schema node may carry `'x-data-class': 'pii'` (also behind a local `$ref`).

```ts
import { classify, schemaDataClasses } from '@tupik/core';
import * as s from '@tupik/schema/builders';

// The builders mark a field with `.pii()` and `.secret()`, which call `classify` for you.
const User = s.object({ id: s.string(), email: s.string().pii(), passwordHash: s.string().secret() });
const PublicUser = s.object({ id: User.entries.id, email: User.entries.email });
schemaDataClasses(s.array(PublicUser)); // { pii: ['email'] }

// One field, marked directly: the way to set `health`, and to mark a field of any other library.
const Chart = s.object({ name: s.string(), diagnosis: classify(s.string(), 'health') });
```

`classify` takes any Standard Schema v1, so a schema from a validator library is marked by field name:
`classify(z.object({ email: z.string(), passwordHash: z.string() }), { email: 'pii', passwordHash: 'secret' })`.

Dictionaries are walked too: the builders' `s.record`, Zod `z.record`, `z.map`, `z.set`, `z.object().catchall()`, Valibot `v.record`, `v.map`,
`v.set`, and JSON Schema `additionalProperties` and `patternProperties`. A value under a dictionary key takes the path
segment `*` (`settings.*.token`), and a secret under it is removed from every value of the response.

Response shaping runs on values returned by the handler and on `ctx.json`; a hand-built `Response` or `ctx.stream`
bypasses it. A status with no response schema is not stripped, but the `secret` fields of every schema of the route
are still removed.

Secret removal works on what is serialized: `toJSON` is resolved first, and a secret field that is a getter also removes
the data it reads from the object's other fields, matched by name and by value. A copy of the secret under another name
that no getter exposes cannot be recognized: declare a response schema so undeclared fields are cut.

A schema whose fields cannot be read (no JSON Schema, no `schemaConverter`, no `fields` in `classify`) cuts nothing.
`dev: true` warns about it at registration, and about a success status without a schema; `inspectRoutes` lists the
statuses in `meta.unshaped`, which `tupik audit` reports as `response-not-shaped`.

Response shaping (undeclared fields cut, `secret` fields removed), OpenAPI `x-data-class`, the audit, MCP, fuzzing
and tracing all read the same marks. Limit: a path inside an opaque schema the walker cannot reach stays on that
schema object only, and a schema derived from it does not see it. A field schema instance shared by two fields
carries its class in both (fails closed).

## The principal in middleware

`access` runs after the middleware, so a session or JWT middleware can prepare the principal. A middleware that needs
the caller earlier (rate limit or idempotency per user, tenant membership) calls `await ctx.getPrincipal()`: it runs
`createApp({ authenticate })` on demand, once per request, and `access` reuses the cached result. It returns the
registered principal or `null` and does not set `ctx.principal`.

```ts
createModule('/users').use(async (ctx, next) => {
  const principal = await ctx.getPrincipal(); // User | null
  ctx.header('x-caller', principal === null ? 'anonymous' : 'user');
  await next();
});
```

## License

MIT
