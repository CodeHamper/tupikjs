# @tupik/core

Zero-dependency core of **Tupik**, a multi-runtime TypeScript web framework: Radix Tree router,
fluent modules (no decorators, no reflection), middleware pipeline and an app engine built on
Web Standards (`Request`/`Response`). It never imports `node:*`, so the same app runs on Node.js,
Bun and Cloudflare Workers through a driver package. Deno and Fastly Compute are compatible through
[`@tupik/edge`](https://github.com/CodeHamper/tupikjs/tree/main/packages/edge), which lists the versions checked.

Documentation: [tupik.org/docs/router](https://tupik.org/docs/router/)

## Install

```bash
npm install @tupik/core
```

Requires an ESM project (`"type": "module"`), Node.js 22.12 or later (or Bun, or Cloudflare Workers) and TypeScript 5.4+.

## Usage

```ts
import { createApp, createModule } from '@tupik/core';

interface User {
  id: string;
}

// Declared once per project: every module types `ctx.principal` with it.
declare module '@tupik/core' {
  interface TupikRegister {
    principal: User;
  }
}

const users = createModule('/users')
  .get('/:id', { access: 'public', handler: (ctx) => ({ id: ctx.params.id }) })
  .post('/', { access: 'authenticated', handler: (ctx) => ctx.status(201).json({ by: ctx.principal.id }) });

const app = createApp({
  // Resolve the caller from a session or a verified token; `null` means anonymous. This one is for the example only.
  authenticate: (ctx): User | null => (ctx.req.headers.get('authorization') === 'Bearer demo' ? { id: 'u1' } : null),
}).register(users);

// `app.fetch` is the universal port: drivers, tests and edge runtimes all call it.
const response = await app.fetch(new Request('http://localhost/users/42'));
console.log(response.status, await response.json()); // 200 { id: '42' }
```

## Key API

| Export | Purpose |
| --- | --- |
| `createModule(prefix?, { access }?)` | Fluent route builder: `get`/`post`/`put`/`patch`/`delete`/`head`/`options`/`route`, `use(middleware)`, `access(rule)`, and the hooks `onStartup`, `onShutdown`, `onRequest`, `preHandler`, `onSend`, `onError` |
| `createApp(options?)` | App engine: `register(...modules)` (all or nothing: a refused route registers none of the call), `use(middleware)`, the same hooks as a module, `notFound(handler)`, `fetch(request, env?, ctx?)`, `matches(request)` (true when a route answers the method and path, for adapters that pass unmatched requests on), `routes`, `start()` and `stop()` (see [Lifecycle](#lifecycle)). Options: see [App options](#app-options) |
| `defineErrors`, `classify`, `inspectRoutes`, `withTags` | Typed error catalog (`ctx.fail`), data classes (`pii`/`health`/`secret`), route metadata |
| `schemaDataClasses`, `routeDataClasses` | Class paths of a schema or a route, for loggers, error reporters and audits |
| `compileResponseShaper` | The response shaping of the engine as a function, for a package that sends data by another way |
| `parseCookies`, `serializeCookie` | The functions behind `ctx.cookie` and `ctx.setCookie` |
| `RadixRouter` | Standalone router: `insert`, `match`, zero-allocation `matchInto(method, path, state)` |
| `HttpError`, `isHttpError` | Expected HTTP failure: `new HttpError(message, { status?, code?, headers?, details? })` answers a JSON body with `toResponse()`. `status` is an integer from 200 to 599 that may carry a body (not 204, 205 or 304); any other value throws a `RangeError`, which in a handler becomes a logged 500 |
| `readLimitedBytes(stream, limit)` | Reads a body stream to its end, as bytes. Above `limit` bytes it cancels the stream and throws `HttpError` 413; a stream error cancels the stream and rejects. Use it to cap a body the handler reads itself |
| `InferSchemaOutput`, `StandardSchemaV1`, `RouteSchema` | Types for the Standard Schema v1 contract (`schema: { body, query, params, headers, response }`) |

Every route declares `access` (`'public'`, `'authenticated'`, a policy or `{ auth, check, owner, ownerMismatch }`) or
inherits the default of its module; without one the route does not compile and `register` throws. Handlers may return a
`Response`, an object (JSON) or a string, or use `ctx.json`, `ctx.text`, `ctx.html`, `ctx.stream`, `ctx.redirect`,
`ctx.status`, `ctx.header`, `ctx.setHeaders`, `ctx.cookie`, `ctx.setCookie` and `ctx.fail`. `ctx.json(data, contentType)`
replaces `application/json; charset=utf-8` in that response, for a client that expects `application/json` alone or a
media type such as `application/vnd.api+json`; the response is shaped as usual. After `ctx.status(204)`, `205` or `304`,
`ctx.json`, `ctx.text`, `ctx.html` and `ctx.stream` answer that status with no body and no `content-type` of their own,
keeping the headers set with `ctx.header` (a stream passed to `ctx.stream` is cancelled).

A parameter or wildcard name has letters, digits and `_`. `__proto__` is reserved: registering a route with it throws.

Without a `params` schema, `ctx.params` is a `Record<string, string>` read from the path, not typed from it: under
`noUncheckedIndexedAccess`, `ctx.params.id` is `string | undefined`. Declare
`schema: { params: s.object({ id: s.string() }) }` (the builders of `@tupik/schema/builders`, or any Standard Schema v1
such as Zod or Valibot) to get a validated `string`.

## App options

| Option | Default | Purpose |
| --- | --- | --- |
| `authenticate` | none | Resolves the principal of a request, or `null`. Runs at most once per request. A route that needs a principal in an app without it makes `register` throw |
| `principalId` | `principal.id`, or the principal itself when it is a primitive | The id that `access.owner` is compared with |
| `services` | `{}` | Dependencies, read as `ctx.deps` |
| `bodyLimit` | 1 MiB | Largest JSON body, in bytes (413 above it). A route may set its own, see [Body limit of a route](#body-limit-of-a-route) |
| `response` | `'strip'` | Response shaping: `'strip'` cuts undeclared fields, `'validate'` also runs the response schema and sends its output, `'off'` keeps undeclared fields. `secret` fields are removed in every mode. Covers returned values and `ctx.json` only, see [Data classes](#data-classes) |
| `schemaConverter` | none | Standard Schema to JSON Schema, for a library that does not expose its fields |
| `middlewareFirst` | `false` | App middleware before the input is read, see [Request order](#request-order) |
| `accessFirst` | `false` | The 401 of a route that needs a principal before the body is read and the input validated (implies `middlewareFirst`) |
| `errorFormat` | `'json'` | `'problem'` for RFC 9457 bodies, see [Error format](#error-format) |
| `onRefusal` | none | Answers what validation and `access` refuse in the app's own format, see [Error format](#error-format) |
| `exposeErrors` | `false` | Sends the message of an unhandled error in the 500 body: keep it off in production |
| `dev` | `false` | Turns configuration mistakes into loud errors and warnings, see [Data classes](#data-classes) |

## Request order

1. Path parameters are decoded (400 `INVALID_PARAM`), then `onRequest` hooks run: app, then module.
2. A JSON body is read (413) and the input validated against the schemas (400). With a `body` schema, invalid JSON is a
   400 and another media type a 415; without one, JSON is parsed when `ctx.body` is first read.
3. `preHandler` hooks: app, then module.
4. App middleware (`app.use`), then module middleware.
5. `access`: `authenticate` (401), `check` (403), `owner` (404).
6. Handler, response shaping, `onSend` hooks: module, then app.

A request refused in steps 1 and 2 therefore runs **no middleware**: its answer has no CORS header, no log line and
does not count against a rate limit. That covers invalid query, params, headers and body, a wrong media type and a
malformed path parameter, not only the 413. `createApp({ middlewareFirst: true })` moves the app middleware to right
after the `onRequest` hooks, around everything else, so those answers pass through it:

```ts
import { createApp } from '@tupik/core';
import { cors, logger, rateLimit } from '@tupik/middleware';

const app = createApp({ middlewareFirst: true })
  .use(cors({ origin: 'https://app.example' }))
  .use(logger())
  .use(rateLimit({ windowMs: 60_000, limit: 100, trust: 'cloudflare' }));
```

With the option on, app middleware sees the raw `ctx.query` and `ctx.headers`, `ctx.params` is empty when a parameter
is malformed, and `ctx.body` is not read yet (`undefined`): a middleware that needs the body reads it from `ctx.req`,
or goes in a module, where the order does not change. The default stays off, because the order is part of the contract.

`createApp({ accessFirst: true })` decides the 401 of a route that needs a principal before the body is read and the input
is validated: an anonymous request with an invalid body gets 401, not 400, and the body is not parsed. A route needs
a principal when its access is `'authenticated'`, a policy function, or an object rule without `auth: 'optional'`
(`check`, `owner` or both). A rule with `auth: 'optional'` stays in the default order: an anonymous request is
allowed there, so its input is validated first and `check` decides after. It implies
`middlewareFirst`, because `authenticate` runs after the app middleware. `check` and `owner` still run after validation,
since they may read the validated input. `authenticate` then runs before module middleware and `preHandler` hooks: a
session middleware that feeds it has to be registered with `app.use`, or every request to the route gets 401. The default
stays off, so an anonymous request with an invalid body still gets 400.

## Body limit of a route

A route option `bodyLimit` replaces the limit of the app for that route, higher or lower:

```ts
import { createModule } from '@tupik/core';

createModule('/catalog')
  .post('/import', { access: 'authenticated', bodyLimit: 8 * 1024 * 1024, handler: (ctx) => ({ rows: (ctx.body as unknown[]).length }) })
  .post('/rename', { access: 'authenticated', bodyLimit: 4 * 1024, handler: () => ({ ok: true }) });
```

Like the option of the app, it counts JSON bodies only. A driver has a limit of its own, for every body and before the
app: `serve` of `@tupik/node` and `@tupik/uws` stops at 1 MiB, so a higher route limit also needs
`serve(app, { bodyLimit })`. The other JSON routes keep the limit of the app, but a handler that reads a body that is not
JSON can then receive up to the limit of the driver. The body is read before `access`, so a high limit on a route is open
to anonymous callers too: keep it to the routes that need it, behind a rate limit with `middlewareFirst`.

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

`createApp({ onRefusal })` gives the first row of the table, except `ctx.fail`, the format of the app. It receives an
`HttpError` with the `status`, `code` and `message` of the refusal, and the validation issues (`{ pointer, message }`) in
`details`:

```ts
import { createApp } from '@tupik/core';

const app = createApp({
  onRefusal: (error) =>
    Response.json({ code: error.code, message: error.message, details: error.details }, { status: error.status }),
});
```

- Returning nothing keeps the standard answer. A translator that throws is logged, and the request stays refused with the
  standard answer.
- The answer is returned through the middleware, never thrown: a logger, an audit or a header middleware sees its status
  after `await next()`, as it sees the standard one.
- `onError` hooks do not receive refusals: they are for failures, and one that answers 500 to everything would turn a
  401 into a 500.
- An answer that is not `application/problem+json` reaches the typed client as `kind: 'http'`, and the OpenAPI document
  keeps describing the standard problem.

## Security notes

- Path params are percent-decoded, but `%2F`, `%5C` and `%00` stay encoded (in single params and in the wildcard),
  so `..%2F..%2Fetc` never becomes `../../etc`. `rawParam` on a `MatchState` gives the capture as received.
- Before matching, the app decodes escapes of unreserved characters only (`A-Z a-z 0-9 - . _ ~`, RFC 3986 §6.2.2.2), so
  `/res%75mo` reaches `/resumo` in `fetch`, `matches` and the `Allow` of 405/OPTIONS. Every other escape, `%2F` included,
  stays encoded and never becomes a segment boundary.
- After validation, `ctx.headers` and `ctx.query` hold the validated values merged over the raw record, so later
  middleware still reads undeclared keys (`authorization`).
- `bodyLimit` (default 1 MiB, 413), of the app or of a route, covers JSON bodies only. A handler that reads another body (`ctx.req.text()`,
  `arrayBuffer()`, a stream) reads it unbounded and must cap the size itself, for example with `readLimitedBytes`.
- `ctx.redirect` accepts any absolute http(s) URL: never pass user input (`?next=`) without checking it against an
  allowlist (open redirect). Any other target (`//host`, `javascript:`, a backslash, CR/LF or another control
  character) throws a `TypeError` before a `Location` header exists: in a handler that is a logged 500 with no
  `Location`.
- A request URL whose path still has `.` or `..` segments (a driver's `RequestLike` that skipped the URL parser, with
  `%2E` as well) is resolved the way `Request.url` resolves it before matching, so no `.` or `..` segment reaches a
  parameter or a wildcard. A name that only contains dots (`a..b`, `..hidden`) is kept, and so is `..%2Fx`, since
  `%2F` stays encoded.
- Failure responses (`HttpError`, `ctx.fail`, 500, and what an `onError` or `onRefusal` hook returns) keep the headers set
  on `ctx` (CORS, `vary`) but drop `set-cookie` and the headers that describe a body (`content-encoding`,
  `content-length`...). A hook that has to send a cookie says so: it sets `set-cookie` on its `Response`, or answers with
  `ctx.json`, which carries every header of `ctx`. A refusal goes back through the middleware, so one that returns
  nothing after `await next()` still adds the headers of `ctx` to it, cookies included, as it does to any response.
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

Response shaping runs on objects returned by the handler and on `ctx.json`, and nowhere else:

| The handler | Undeclared fields | `secret` fields | `pii` and `health` fields |
| --- | --- | --- | --- |
| returns an object or calls `ctx.json`, status with a schema | cut | removed | sent |
| the same, status without a schema | sent | removed (those of every response schema of the route) | sent |
| builds the response: `new Response`, `Response.json`, `ctx.text`, `ctx.html`, `ctx.stream`, a returned string, `HttpError` `details` | sent | **sent** | sent |

For the last row, pick the fields yourself before you serialize them. `tupik-lint` (`tupik/no-raw-row-response`) warns
about a database row in most of these forms. `pii` and `health` only mark a field: who may read it is up to `access`.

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
import { createModule } from '@tupik/core';

createModule('/users').use(async (ctx, next) => {
  const principal = await ctx.getPrincipal(); // User | null
  ctx.header('x-caller', principal === null ? 'anonymous' : 'user');
  await next();
});
```

## License

MIT
