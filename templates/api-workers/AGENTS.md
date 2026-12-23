# AGENTS.md

Rules for coding agents (and people) working on this Tupik API. They come from the Tupik skill in
`.claude/skills/tupik/SKILL.md`, which also has recipes, the middleware list and common mistakes with their fixes.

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

## Commands

| Command | What it does |
| --- | --- |
| `npm run typecheck` | Type-checks the app (a route without `access` does not compile) |
| `npm run audit` | `tupik audit`: security report of the routes; fails on errors |
| `npm run contract` | Compares the routes with `contract/baseline.json`; fails on a change that breaks clients and on a weaker protection (`WEAKENED`) |
| `npm run routes` | Every route with its access rule, auth level, sensitive data and tags |
| `npm run request -- GET /path` | Calls the app in process and prints `{ status, headers, body }` as JSON; add `--header "name: value"` and `--body '{...}'`. Use it to check a route instead of starting a server |
| `npm run data-map` | Personal data map (LGPD/GDPR) in `docs/data-map.md` |
## Migrating an existing app

When this project replaces routes or pages of another app (Next.js, Astro, Express, Hono), move it gradually: keep the
old app deployed, record a golden list of its URLs with the status and body each one must keep, port **one route
family per pull request** and compare it against that list before the next one. Never rewrite everything in one
change, and keep every public URL or declare a redirect for it. The mapping tables (Astro → Tupik, Next.js → Tupik)
and the step-by-step plan are in the migration guide: https://tupik.org/docs/migration/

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
