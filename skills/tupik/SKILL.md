---
name: tupik
description: Write and review TypeScript APIs built with the Tupik framework (@tupik/core, @tupik/middleware, @tupik/schema, @tupik/testing and the other @tupik/* packages). Use when adding or changing routes, middleware, auth, sessions, data classes, error catalogs, webhooks or tests in a Tupik app, or when reviewing code that imports @tupik/*.
---

# Tupik

Tupik is a TypeScript web framework that is secure by construction: every route says who may call it,
validates its input, classifies sensitive fields and raises typed errors. The rules below are what make
that true. Code that breaks them may still compile; it is still wrong.

## Mental model

- **Module** (`createModule(prefix)`): a fluent builder of routes. `.use(middleware)` and `.access(rule)`
  apply to the routes declared **after** the call, so put them first.
- **App** (`createApp(options).register(...modules)`): owns `authenticate` (request to principal or `null`),
  response shaping and the error handling. `app.fetch(request, env?, ctx?)` is the only entry point; drivers
  (`@tupik/node`, `@tupik/bun`, `@tupik/uws`, `@tupik/edge`, `@tupik/hono`) and tests all call it.
- **Request order:** app `onRequest`, module `onRequest`, body parse, **validation (400)**, `preHandler` hooks,
  app middleware, module middleware, **access** (`authenticate` then 401, `check` then 403, `owner` then 404),
  handler, shaping of returned objects and `ctx.json` (undeclared and `secret` fields cut), `onSend` hooks. A request refused
  before the middleware (400, 413, 415) has no CORS, log or rate-limit hit; `createApp({ middlewareFirst: true })`
  runs app middleware first (`ctx.body` is then not read yet in it), and `createApp({ accessFirst: true })` also
  answers the 401 before the body and the validation. Middleware that
  needs the caller (rate limit or idempotency per user, tenant membership) uses `await ctx.getPrincipal()`:
  it runs `authenticate` once per request and `access` reuses the result.
- **Principal:** declare its type once with `TupikRegister`; `ctx.principal` is then typed per route
  (`null` on public routes, always set on authenticated ones).

## Non-negotiable rules

1. **Every route declares `access`.** Use `'authenticated'`, a policy `(ctx) => boolean`, or
   `{ auth, check, owner }`. A route without it does not compile and `register` throws.
2. **Never `access: 'public'` for convenience.** Public is a decision for routes anyone may call
   (health, sign-in, sign-up, signed webhooks, public catalog). If the route touches user data, it is not public.
3. **Records of a user check their owner.** A route that reads or changes a record by id uses
   `access: { owner: (ctx) => ownerIdOf(ctx.params.id) }` (anyone else gets 404) or scopes the query by
   `ctx.principal.id` / the tenant. Never trust an id from the request alone.
4. **Validate every input.** Give `schema.body`, `schema.query` and `schema.params` a Standard Schema
   (the builders of `@tupik/schema/builders`, or Zod, Valibot, ArkType, the `@tupik/schema` adapters). Never
   read `ctx.req.json()` by hand.
5. **Declare the response and classify sensitive fields.** `schema.response[status]` plus
   `classify(schema, { email: 'pii', diagnosis: 'health', passwordHash: 'secret' })`. Undeclared fields
   and `secret` fields are cut from what the handler returns and from `ctx.json`, and only there: `new Response`,
   `Response.json`, `ctx.text`, `ctx.html` and `ctx.stream` send everything, so never pass them a row. `pii` and
   `health` fields are sent. The classes live on the fields: `s.array(schema)`, a spread of `schema.entries` and
   nesting keep them (as do `.extend()` and `.pick()` in Zod).
6. **Errors come from the catalog.** Declare codes once with `defineErrors`, list them in the route
   `errors` and raise them with `return ctx.fail('CODE')`. Do not build error JSON by hand.
7. **Rate limit writes and sign-in.** `rateLimit({ windowMs, limit, trust })` with `trust: 'cloudflare'` or
   `'proxy'` only when that proxy is really in front of the app; otherwise pass `keyGenerator`.
8. **Secrets come from the environment.** Read them through `@tupik/env` (`defineEnv`, `secret()`), never
   as literals in the code.
9. **Never log request bodies, headers, tokens or classified fields.** Log an allow-list of fields or use the
   redacting loggers (`logger()` from `@tupik/middleware`, `createLogger` from `@tupik/infra`).
10. **Passwords use `@tupik/password`** (Argon2id). Never SHA-256, never a homemade hash.
11. **Never weaken a rule to make a check pass.** Unless the person asked for that exact change, do not loosen `access`,
    remove or lower a data class, drop a schema or a rate limit, delete or skip a security test, add `acceptAudit` or
    a lint suppression, or write `contract/baseline.json` again. If you cannot fix the cause, say which check is still
    failing and why.

## Minimal app

```ts compile
import { classify, createApp, createModule, defineErrors } from '@tupik/core';
import { rateLimit } from '@tupik/middleware';
import * as s from '@tupik/schema/builders';

interface User {
  id: string;
}

declare module '@tupik/core' {
  interface TupikRegister {
    principal: User;
  }
}

interface NoteRow { id: string; ownerId: string; title: string; text: string; locked: boolean }
const notes = new Map<string, NoteRow>();

const Note = classify(s.object({ id: s.string(), title: s.string(), text: s.string() }), { text: 'pii' });
const title = s.string({ min: 1, max: 200 });
const text = s.string({ max: 10_000 });
const NoteInput = s.object({ title, text });
const NotePatch = s.object({ title: title.optional(), text: text.optional() });
const NoteParams = s.object({ id: s.string({ min: 1, max: 64 }) });
const Errors = defineErrors({
  NOTE_NOT_FOUND: { status: 404, title: 'Note not found' },
  NOTE_LOCKED: { status: 409, title: 'The note is locked' },
});

const health = createModule().get('/health', { access: 'public', handler: () => ({ ok: true }) });

const notesModule = createModule('/notes')
  .use(rateLimit({ windowMs: 60_000, limit: 60, trust: 'cloudflare' }))
  .post('/', {
    access: 'authenticated',
    schema: { body: NoteInput, response: { 201: Note } },
    handler: (ctx) => {
      const note: NoteRow = { id: crypto.randomUUID(), ownerId: ctx.principal.id, locked: false, ...ctx.body };
      notes.set(note.id, note);
      return ctx.status(201).json(note); // ownerId and locked are cut: Note does not declare them
    },
  })
  .patch('/:id', {
    access: { owner: (ctx) => notes.get(ctx.params.id)?.ownerId },
    schema: { params: NoteParams, body: NotePatch, response: { 200: Note } },
    errors: [Errors.NOTE_NOT_FOUND, Errors.NOTE_LOCKED],
    handler: (ctx) => {
      const note = notes.get(ctx.params.id);
      if (note === undefined) return ctx.fail('NOTE_NOT_FOUND'); // deleted between the owner check and now
      if (note.locked) return ctx.fail('NOTE_LOCKED');
      Object.assign(note, ctx.body);
      return note;
    },
  });

export const app = createApp({
  authenticate: (ctx): User | null => (ctx.req.headers.get('authorization') === 'Bearer demo' ? { id: 'u1' } : null),
}).register(health, notesModule);
```

The builders expose their JSON Schema, so the engine knows the fields of `Note` and cuts the rest. A schema of
another library that does not expose one needs `createApp({ schemaConverter })`, or the list of fields:
`classify(schema, classes, { fields: [...] })`.

## Recipes

Short, compiling versions live in the references; use them as the starting point.

| Need | Use | Reference |
| --- | --- | --- |
| CRUD where each user sees only their records | `access: { owner }`, list scoped by `ctx.principal.id` | [recipes.md](references/recipes.md#crud-with-owner) |
| Cookie sign-in for a browser app | `session()` + `csrf({ session })` + `@tupik/password` | [recipes.md](references/recipes.md#session-and-csrf) |
| Workspaces / SaaS tenants | `tenant({ verify })`, queries filtered by tenant id | [recipes.md](references/recipes.md#multi-tenant) |
| Provider webhooks and retries | `webhookSignature` + `idempotency` | [recipes.md](references/recipes.md#webhook-and-idempotency) |
| Cloudflare Workers + D1 | `defineEnv` with `binding.d1()`, `withEnv`, `getEnv` | [recipes.md](references/recipes.md#cloudflare-workers-and-d1) |
| OpenAPI and a typed client | `generateOpenApiDocument`, `createTypedClient<typeof app>` | [recipes.md](references/recipes.md#openapi-and-typed-client) |
| Access rules in depth | keywords, policies, `auth: 'optional'`, `ownerMismatch` | [access.md](references/access.md) |
| Data classes, response shaping, errors | `classify`, `response` modes, `defineErrors` | [data-and-errors.md](references/data-and-errors.md) |
| Which middleware, with which safe options | the full list | [middleware.md](references/middleware.md) |
| Audit, fuzz, lint, generated tests | `tupik audit`, `tupik fuzz`, `tupik-lint` | [tooling.md](references/tooling.md) |

## Before you finish

Run these and fix every finding before calling the change done:

1. Typecheck passes (a route without `access` is a type error).
2. `tupik audit <app module>` has no `error` (in a create-tupik project: `npm run audit`). Read each `warning`:
   `id-without-owner` and `write-without-rate-limit` are almost always real bugs. Accept a finding only on the
   route and with a reason: `tags: [acceptAudit('public-sensitive-data', 'sign-up receives the e-mail')]`.
3. `tupik fuzz <app module> --principals principals.json --fixtures fixtures.json` reports 0 failures.
4. `tupik-lint src` is clean (`tupik/no-unscoped-lookup`, `no-raw-row-response`, `no-log-request-data`, `no-dynamic-key-write`,
   `no-hardcoded-secret`).
5. The access tests from `generateAccessTests(app, { principals, fixtures })` run in the test suite and pass,
   and every new `owner` route has a fixture.
6. Every new route has `access`, input schemas, a response schema, and classified `pii`/`health`/`secret` fields.
7. `tupik contract check <app module> --baseline contract/baseline.json --fail-on-breaking --fail-on-weakening` passes
   (in a create-tupik project: `npm run contract`). A `WEAKENED` line is a protection that is gone: restore it.
8. The checks can fail. For a new access rule or security test, break it on purpose (`owner` to `() => true`, a class
   removed), confirm that a test or the contract check refuses it, then undo. A check that stays green tests nothing.

## Common AI mistakes

| Mistake | Correction |
| --- | --- |
| `access: 'public'` to make a 401 go away | Fix `authenticate` or the test credentials; keep `'authenticated'` or an owner rule |
| `access: 'authenticated'` on `GET /things/:id` | `access: { owner: (ctx) => ownerOf(ctx.params.id) }` or filter by `ctx.principal.id` |
| `.use(mw)` after the routes | Middleware covers only routes declared after `.use`; move it up |
| `owner` changed to `'authenticated'` or `'public'`, or a class removed, to turn a check green | Fix the credentials, the fixture or the `owner` function; the contract check reports the change as `WEAKENED` |
| `Response.json(row)` or `ctx.text(JSON.stringify(row))` | Return the object or use `ctx.json`: the shaper does not run on a hand-built response |
| Returning the database row as is | Declare `schema.response`; the shaper cuts fields it does not declare |
| `ctx.status(409).json({ error: '...' })` | `defineErrors` + `errors: [...]` + `return ctx.fail('CODE')` |
| `rateLimit({ windowMs, limit })` with no key | Add `trust` (only behind that proxy) or `keyGenerator` |
| `const SECRET = 'abc...'` or `process.env.X!` | `defineEnv({ X: secret({ minLength: 32 }) }).parse()` |
| `console.log(ctx.body)` / logging headers | Log ids and an allow-list; use the redacting loggers |
| `crypto.subtle.digest('SHA-256', password)` | `hashPassword` / `verifyPassword` / `needsRehash` from `@tupik/password` |
| Trusting `x-workspace-id` directly | `tenant({ from: 'header', verify })`; `verify` checks membership |
| `cors({ origin: '*', credentials: true })` | List the origins; Tupik throws on this combination |
| Parsing the body with `await ctx.req.json()` | `schema.body` and read the typed `ctx.body` |

The same mistakes with code, and what Tupik reports for each, are in [mistakes.md](references/mistakes.md).

## References

- [references/access.md](references/access.md): access rules, principal, owner checks, policies.
- [references/data-and-errors.md](references/data-and-errors.md): validation, data classes, response shaping, error catalog.
- [references/recipes.md](references/recipes.md): CRUD with owner, session and CSRF, multi-tenant, webhooks, D1, passwords, OpenAPI and client.
- [references/middleware.md](references/middleware.md): every middleware and its safe configuration.
- [references/tooling.md](references/tooling.md): audit, fuzz, lint, access tests, contract checks, MCP.
- [references/mistakes.md](references/mistakes.md): wrong code next to the fix.
