# Tooling: prove the rules hold

Types catch a missing `access`. These tools catch the rest. Run all of them before finishing a change.

| Tool | Package | Catches |
| --- | --- | --- |
| `tupik audit <module>` | `@tupik/openapi` | public routes, `pii`/`health` on public routes (error; accept per route with a reason), writes without rate limit, `:id` routes without owner or policy, breaking contract changes with `--baseline` |
| `tupik fuzz <module>` | `@tupik/testing` (also `tupik-fuzz`) | 5xx on hostile input, leaked `secret`/`health` fields, cross-principal access, prototype pollution |
| `tupik-lint <paths>` | `@tupik/lint` | injection (SQL, shell, HTML, `eval`), SSRF, path traversal, open redirects, unscoped lookups by id (BOLA), whole body written to the database, raw rows and stack traces returned, request data in logs, weak cookies, CORS and crypto, hard-coded secrets |
| `generateAccessTests(app, ...)` | `@tupik/testing` | 401 without principal; owner served; other principal gets 403/404 |
| `tupik data-map <module>` | `@tupik/openapi` | personal data inventory (LGPD/GDPR) per route |
| `tupik contract check` | `@tupik/openapi` | against a baseline: removed routes and error codes, new required inputs (`--fail-on-breaking`); a looser access rule, a field that lost its data class, a schema or rate limit that is gone (`--fail-on-weakening`) |

`<module>` is a file that exports the app as `default` or `app` (built JS, or `src/app.ts` through `tsx`/`bun`).

## Commands

```bash
npx tupik audit src/app.ts --fail-on error           # --format sarif --out audit.sarif for code scanning
npx tupik fuzz src/app.ts --principals test/principals.json --fixtures test/fixtures.json --seed 7
npx tupik-lint src                                     # --format sarif for GitHub code scanning
npx tupik data-map src/app.ts --out docs/data-map.md
npx tupik contract check src/app.ts --baseline contract/baseline.json --fail-on-breaking --fail-on-weakening
```

The generated access tests come from the rules, so changing `owner` to `'public'` removes the tests of that rule and
the suite stays green with fewer of them. `--fail-on-weakening` is the check that notices (`WEAKENED` lines). When the
person did ask for the looser rule, write the baseline again (`tupik contract snapshot`) and say so: its diff is what
the reviewer approves.

A fuzz failure prints a reduced input (`minimal`) and `--replay tf1_...`: run `tupik fuzz` again with that flag and the
same `--principals` and `--fixtures` to send only that request, before and after the fix.

Exit codes: `0` clean, `1` findings (or failures), `2` bad usage, `3` error (audit, fuzz, contract).
`tupik-lint` exits `1` only on `error` findings; treat its warnings as review items, not noise.

`principals.json` holds two signed-in callers and, optionally, `anonymous`: what a request without a principal
still sends (for example an anonymous CSRF cookie and header, so it passes `csrf()` and gets its 401 from
`access`). `fixtures.json` holds one valid request per route, keyed by `'METHOD /path'`, whose params name a
record owned by `owner`:

```json
{ "owner": { "headers": { "authorization": "Bearer ana" } }, "other": { "headers": { "authorization": "Bearer bia" } } }
```

```json
{ "GET /notes/:id": { "params": { "id": "note-of-ana" } }, "POST /notes": { "body": { "title": "t", "text": "x" } } }
```

## In the test suite

```ts compile
import { createApp, createModule } from '@tupik/core';
import { fuzz, generateAccessTests } from '@tupik/testing';
import { describe, expect, it } from 'vitest';
import * as s from '@tupik/schema/builders';

interface User { id: string }
declare module '@tupik/core' {
  interface TupikRegister { principal: User }
}

const notes = new Map([['note-of-ana', { id: 'note-of-ana', ownerId: 'ana', title: 'hi' }]]);
const app = createApp({
  authenticate: (ctx) => {
    const id = ctx.req.headers.get('authorization')?.replace(/^Bearer /, '');
    return id === 'ana' || id === 'bia' ? { id } : null;
  },
}).register(
  createModule('/notes').get('/:id', {
    access: { owner: (ctx) => notes.get(ctx.params.id)?.ownerId },
    schema: { params: s.object({ id: s.string({ max: 64 }) }) },
    handler: (ctx) => notes.get(ctx.params.id),
  }),
);

const principals = { owner: { headers: { authorization: 'Bearer ana' } }, other: { headers: { authorization: 'Bearer bia' } } };
const fixtures = { 'GET /notes/:id': { params: { id: 'note-of-ana' } } };

describe('access rules', () => {
  for (const test of generateAccessTests(app, { principals, fixtures })) (test.skip ? it.skip : it)(test.name, test.run);
});

it('survives hostile input', async () => {
  const report = await fuzz(app, { principals, fixtures, foreignIds: ['note-of-bia'], seed: 1 });
  expect(report.failures).toEqual([]);
});
```

A skipped access case means a fixture is missing: add it instead of leaving the skip. When middleware such as
`csrf()` answers a request without a principal before `access` (403 instead of 401), give
`principals.anonymous` the credentials of a guest (`{ headers: { cookie, 'x-csrf-token' } }`), not the fixtures.

## Accepting an audit finding

Some findings are true and intended: sign-up and sign-in must be public and receive the e-mail. Accept them on
the route, with the reason; the report keeps them as `note` with `accepted: <reason>` (SARIF: suppressed in
source). There is no global switch.

```ts compile
import { classify, createModule } from '@tupik/core';
import { acceptAudit } from '@tupik/openapi';
import * as s from '@tupik/schema/builders';

const Credentials = classify(s.object({ email: s.string({ format: 'email', max: 254 }), password: s.string({ min: 12, max: 1024 }) }), { email: 'pii', password: 'secret' });

export const auth = createModule('/auth', { access: 'public' }).post('/login', {
  tags: [acceptAudit('public-sensitive-data', 'sign-in must be public and receive the e-mail; rate limited per IP')],
  schema: { body: Credentials },
  handler: () => ({ ok: true }),
});
```

Scope the acceptance to the fields it was written for, so a later `health` field reopens the finding instead of
passing silently. The scope is `{ classes, fields }`, with the paths the report shows (`body.email`,
`response.200.profile.diagnosis`); a field must match every dimension you list:

```ts compile
import { classify, createModule } from '@tupik/core';
import { acceptAudit } from '@tupik/openapi';
import * as s from '@tupik/schema/builders';

const SignUp = classify(s.object({ email: s.string({ format: 'email', max: 254 }), name: s.string({ max: 80 }) }), { email: 'pii' });

export const signUp = createModule('/sign-up', { access: 'public' }).post('/', {
  tags: [acceptAudit('public-sensitive-data', 'sign-up needs the e-mail before there is a user', { classes: ['pii'], fields: ['body.email'] })],
  schema: { body: SignUp },
  handler: () => ({ ok: true }),
});
```

Two rules want a decision in code, not an acceptance. `idempotency-without-principal` (warning on an authenticated
route): pass `principal` to `idempotency()` so keys are per caller, or `principal: false` to say that sharing is
deliberate. `response-not-shaped` (warning): a status whose schema has no field list is sent as is, so declare its
fields with a JSON Schema or `classify(schema, classes, { fields })`. A route with no response schema is only a note.

## Other helpers from `@tupik/testing`

- `createTestApp(app)`: `get`/`post`/`put`/`patch`/`delete`/`inject` through `app.fetch`, no socket.
- `createTestClock()`: `new MemoryStore({ now: clock.now })`, then `clock.advance(60_000)` instead of a sleep.
- `injectFaults(store, { increment: 3 })`: the third `increment` fails; assert that the request is not let through.
- `expectContract(app, { method, path, request, expect })`: the response matches `schema.response[status]`.
- `expectProblem(response, { status, type })`: an RFC 9457 problem; takes a `Response` or the result of `createTestApp`.

## MCP

`createMcpServer(app, { name, version })` from `@tupik/mcp` exposes routes tagged `tags: ['mcp']` as MCP tools.
Calls go through `app.fetch` with the caller's `authorization`/`cookie`, so access rules apply unchanged, and
`pii`/`health` fields are removed unless `allowDataClasses` releases them. Do not tag a route for MCP to bypass
its access rule; there is no bypass.
