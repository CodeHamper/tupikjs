# @tupik/testing

In-process TestKit for **Tupik** apps: inject requests through `app.fetch` without opening a socket, post page
forms, and assert route contracts (`schema.response`), redirects, rejected forms and RFC 9457 problems. Web Standards only.

Documentation: [tupik.org/docs/security-testing](https://tupik.org/docs/security-testing/)

## Install

```bash
npm install -D @tupik/testing
```

## Usage

```ts
import { createApp, createModule } from '@tupik/core';
import * as s from '@tupik/schema/builders';
import { createTestApp } from '@tupik/testing';

const TodoInput = s.object({ title: s.string({ min: 1 }) });

const app = createApp().register(
  createModule('/todos').post('/', {
    access: 'public', // demo only: real writes use 'authenticated' or an owner rule
    schema: { body: TodoInput },
    handler: (ctx) => ctx.status(201).json({ saved: ctx.body }),
  }),
);

const t = createTestApp(app);
const res = await t.post('/todos', { title: 'write docs' });
console.log(res.status, res.json()); // 201 { saved: { title: 'write docs' } }
await t.close();
```

## Key API

| Export | Purpose |
| --- | --- |
| `createTestApp(app, { baseUrl? })` | `inject`/`get`/`post`/`put`/`patch`/`delete`/`head`/`close` |
| `expectContract(app, { method, path, request?, expect? })` | Sends the request and validates the body against `schema.response[status]` |
| `expectProblem(response, { status?, type? })` | Asserts an `application/problem+json` response; takes a `Response` or the `InjectResponse` of `createTestApp` |
| `expectValid(schema, value)` (async) / `expectType<T>(value)` | Runtime and compile-time assertions |
| `t.submitForm(path, fields?, { action?, multipart?, headers?, cookies?, query? })` | Posts a form to a page as a browser does (see [Page forms](#page-forms)) |
| `expectRedirect(response, { status?, location? })` | Asserts a redirect (303 by default) and returns its `location` |
| `expectFormErrors(response, { status?, errors?, values? })` | Asserts a rejected form post (422 by default): the page rendered again with the messages and the echoed values, or the `INVALID_FORM` JSON |
| `generateAccessTests(app, { principals: { owner, other, anonymous? }, fixtures })` | Cases "rejects an anonymous request (401)" for routes that require a principal and, for `owner` routes, "serves the owner" and "hides the owner's record from another principal" (403 or 404) |
| `fuzz(app, { principals?, fixtures?, foreignIds?, seed?, runs?, shrinkRuns?, replay? })` / `formatFuzzReport` | Seeded hostile inputs per route: asserts no 5xx, no secret (or, to non-owners, health) field, no cross access, no prototype pollution. Each failure has a reduced input and a replay token |
| `tupik-fuzz <module>` (also `tupik fuzz`) | The fuzzer as a CLI (`--principals`, `--fixtures`, `--foreign-ids`, `--seed`, `--runs`, `--shrink-runs`, `--replay`, `--format text\|json`, `--out`). Exit codes: 0 no failures, 1 failures, 2 usage, 3 error |
| `createTestClock(start?)` | `{ now, advance(ms), set(time) }`: a clock for the `now` option of stores and middleware |
| `injectFaults(target, { method: calls })` | `{ target, calls(method) }`: the same object with chosen calls failing |
| `TestPrincipals` | `{ owner?, other?, anonymous? }`, each `{ headers?, cookies? }` |
| `storageContract({ create, elapse?, ttlMs? })` | Cases a key/value storage with optional TTL must pass (`get`, `set`, `delete`, `clear`, optional `keys`: the `Storage` of `@tupik/infra`) |
| `ttlStoreContract({ create, elapse?, ttlMs?, atomicAdd? })` | Cases a TTL store must pass (`get`, `add`, `set`, `delete`: the `TtlStore` of `@tupik/middleware`), including a single winner for concurrent `add` and, when the store has them, `setIf` and `deleteIf` |
| `sessionStoreContract({ create, elapse?, ttlMs?, atomic? })` | Cases a session store must pass (`get`, `set`, `delete`, `deleteByUser`, optional `destroy`, `touch`, `extend` and `rotate`: the `SessionStore` of `@tupik/middleware`), races between a renewal, an update and a logout included |
| `rateLimitStoreContract({ create, elapse?, ttlMs?, atomic? })` | Cases a fixed-window counter must pass (`get`, `increment`: the `RateLimitStore` of `@tupik/middleware`), including concurrent hits |

### Page forms

A page of `@tupik/pages` takes its form as a POST to its own URL. `submitForm` builds that request, so a test reads
like the form: the fields, the action name, and the two answers a form has.

```ts
import { createTestApp, expectFormErrors, expectRedirect } from '@tupik/testing';

const t = createTestApp(app);

// Handled: 303 to the page (post, redirect, get), or wherever `handle` redirects.
const saved = await t.submitForm('/signup', { email: 'ana@example.com', password: 'correct horse', terms: true });
const location = expectRedirect(saved, { location: '/welcome' });
const welcome = await t.get(location, { cookies: { session: 'abc' } });

// Rejected: 422 and the page rendered again with the messages and the submitted values.
const rejected = await t.submitForm('/signup', { email: 'taken@example.com', password: 'correct horse' });
await expectFormErrors(rejected, { errors: { email: 'This e-mail is already registered' }, values: { email: 'taken@example.com' } });

// A named action of the page (`actions: { rename, remove }`) is `?action=<name>`.
await t.submitForm('/settings', { name: 'Ana' }, { action: 'rename', cookies: { session: 'abc' } });
```

- **Fields**: a plain object is posted urlencoded; `true` is a checked box (`on`), `false`, `null` and `undefined`
  post nothing, a list posts the name once per item. A `Blob` among the fields, or `multipart: true`, posts
  `multipart/form-data`. A `FormData` or `URLSearchParams` goes as it is.
- **Headers**: `accept: text/html` and the `origin` of the test app, as a browser sends with a form of the site. A
  header you pass wins: `headers: { origin: 'https://evil.example' }` checks that the page answers 403.
- **`expectRedirect`**: the status must be 303 (or `status`) and `location`, when given, must match: a string as
  written (an absolute location also by its path), or a `RegExp`. The error says what came instead.
- **`expectFormErrors`**: the status must be 422 (or `status`, for `actionError(errors, status)`). With the page
  rendered again, each message of `errors` must be in the text a visitor reads and each of `values` in the `value`
  of the `<input>` (or the text of the `<textarea>`) of that name. A page decides its own markup, so the field a
  message sits next to is not checked there, and a value echoed into another control (a `<select>`) is not read.
  When the form takes callers the page would refuse, the answer is the JSON `{ code: 'INVALID_FORM', errors }`:
  then the messages are compared field by field, and the result carries `errors`.
- A field the input schema marks `secret` is never echoed: `expect(rejected.text).not.toContain(password)` holds.

### Authorization tests and fuzzing

```ts
import { fuzz, generateAccessTests } from '@tupik/testing';

const principals = {
  owner: { headers: { authorization: 'Bearer ana' } },
  other: { headers: { authorization: 'Bearer bia' } },
  // What a request without a principal still carries, so it reaches the 401 of access. Here: a CSRF token that
  // csrf() issued with no session, sent as cookie and header.
  anonymous: { headers: { 'x-csrf-token': anonCsrf }, cookies: { '__Host-tupik_csrf': anonCsrf } },
};
const fixtures = { 'GET /notes/:id': { params: { id: 'note-of-ana' } } };

for (const c of generateAccessTests(app, { principals, fixtures })) (c.skip ? it.skip : it)(c.name, c.run);

it('survives hostile input', async () => {
  const report = await fuzz(app, { principals, fixtures, foreignIds: ['note-of-bia'], seed: 1 });
  expect(report.failures).toEqual([]);
});
```

A fixture names a valid request and, for routes with params, a record owned by `principals.owner`. Inputs come from
the JSON Schema of each route (own `jsonSchema`, Standard JSON Schema or `schemaConverter`), with generic inputs
otherwise; body-shape and prototype-pollution attacks always run, the rest is sampled (`runs` per route) from the seed.

`principals.anonymous` is optional. Without it, the anonymous case sends no headers or cookies, so an app with `csrf`
answers 403 on writes before `access` gives its 401. With it, the generated tests, the fuzzer and `tupik-fuzz --principals`
(`{ owner, other, anonymous? }` in the JSON file) send those values and still check for the 401. A principal's values
win over a fixture's.

#### From a failure to a fix

Each failure in the report has the smallest input that was found to fail the same way, and a token that sends it again:

```text
FAIL server-error POST /orders | body.note: huge string
     POST /orders
     500 boom
     minimal: POST /orders body {"note":"AAAA..."}
     replay: --replay tf1_TcyxCsIwGIXRV_n...
```

```bash
npx tupik fuzz ./dist/app.js --principals principals.json --fixtures fixtures.json --replay tf1_TcyxCsIwGIXRV_n...
```

In a test, `fuzz(app, { principals, fixtures, replay: 'tf1_...' })` keeps the case after the fix.

- The reduction removes fields, query keys and list items, shortens strings and simplifies numbers while the request
  still fails for the same reason (for a 5xx, with the same status). Two bugs that answer alike cannot be told apart, so
  the reduced input may show another one than the original.
- It sends up to 200 more requests per failure, after all the cases (`shrinkRuns` or `--shrink-runs`; `0` turns it off).
  Run the fuzzer against data you can throw away, as before.
- The token holds the route, the kind of principal and the input, including what the fixture put in the path, the query
  and the body. It has no headers and no cookies: pass the same `principals` and `fixtures` again. A token that needs
  them, or a route that is gone, is an error and not a pass.
- `reproducible: false` means that the request did not fail when sent by itself, so the failure depends on what earlier
  requests left behind. Its input is not reduced; run the seed again.

### Time and failures without waiting

The stores and the time-based middleware of `@tupik/middleware` take a `now` option. `createTestClock` gives them a
clock that the test moves, and `injectFaults` makes chosen calls of a store fail:

```ts
import { createApp, createModule } from '@tupik/core';
import { MemoryStore, rateLimit } from '@tupik/middleware';
import type { RateLimitStore } from '@tupik/middleware';
import { createTestApp, createTestClock, injectFaults } from '@tupik/testing';
import { expect, it } from 'vitest';

const login = (store: RateLimitStore) =>
  createTestApp(
    createApp().register(
      createModule('/login', { access: 'public' })
        .use(rateLimit({ windowMs: 60_000, limit: 1, store, keyGenerator: () => 'one-client' }))
        .post('/', { handler: () => ({ ok: true }) }),
    ),
  );

it('opens a new window after a minute', async () => {
  const clock = createTestClock();
  const t = login(new MemoryStore({ now: clock.now }));
  expect((await t.post('/login')).status).toBe(200);
  expect((await t.post('/login')).status).toBe(429);
  clock.advance(60_000);
  expect((await t.post('/login')).status).toBe(200);
});

it('does not let a request through when the store fails', async () => {
  const faulty = injectFaults<RateLimitStore>(new MemoryStore(), { increment: 1 });
  expect((await login(faulty.target).post('/login')).status).toBe(500);
  expect(faulty.calls('increment')).toBe(1);
});
```

- A fault is a call number (from 1), a list of them or `'all'`. The long form is `{ calls, when, error }`:
  `when: 'after'` lets the call do its work and then fails, as when a write lands and its answer is lost.
- Only calls made through `faulty.target` count, not those the object makes to itself.
- The clock does not replace `Date` or timers. For code that has no `now` option, use the fake timers of your runner.

### Contract suites for adapters

When you write an adapter for one of the storage interfaces (over Redis, a SQL table, a remote key/value service),
run the contract against it. Each function returns cases to register with your test runner; a case creates its own
adapter and rejects with a message that names the rule and what the adapter answered.

```ts
import { storageContract, ttlStoreContract } from '@tupik/testing';

// The adapter takes a clock: expiry is checked without waiting.
for (const c of storageContract({ create: (now) => new MyStorage({ now }) })) it(c.name, c.run);

// The backend has its own clock: really wait. Run the cases concurrently, so that they wait together.
const sleep = (ms: number): Promise<void> => new Promise<void>((resolve) => setTimeout(resolve, ms));
for (const c of ttlStoreContract({ create: () => new MyRedisTtlStore(client), elapse: sleep, ttlMs: 4000 })) it.concurrent(c.name, { timeout: 30_000 }, c.run);
```

- `create(now)` must return a new, empty adapter each time (a fresh table, a unique key prefix).
- `ttlMs` (default 1000) is an even integer `>= 2`; a single wait is `1.5 * ttlMs` at most, the waits of a case add up to
  `2.75 * ttlMs` at most, and a case never checks an entry at the exact instant of expiry. An entry that has to be live
  is read at least half a TTL before it expires: with real waits, that half is the slack for a slow machine, so a
  `ttlMs` of a few hundred ms fails now and then on a busy CI runner.
- `storageContract`: a missing key reads as `undefined`, values come back equal, `delete` answers whether a live
  entry was removed, an entry without `ttlMs` does not expire, one with `ttlMs` does, `set` replaces the expiry along
  with the value, `clear` empties the storage, and `keys()` (when the adapter has it) lists live keys by prefix.
- `ttlStoreContract`: `add` stores only on an absent or expired key, answers whether it stored and neither replaces
  nor extends a live value; `set` replaces the value and starts a new TTL; `delete` on a missing key is not an error;
  text (NUL and quotes included) comes back unchanged and keys are compared exactly; several concurrent `add` calls for
  one key, absent or expired, have exactly one winner, and so do `setIf` and `deleteIf` when the store has them.
  `atomicAdd: false` leaves the concurrent `add` cases out for a backend without a conditional write: such a store can
  run a request twice under `idempotency`.
- `sessionStoreContract`: the whole record comes back until its `expiresAt`; `deleteByUser` removes the sessions of that
  user only; `touch` and `extend` (when the store has them) never create a record, and `extend` changes nothing but the
  expiry. Next to a concurrent `touch` the data stays, and next to a concurrent delete the session stays deleted.
  `rotate` moves the record with its user and expiry; a concurrent `touch` moves along or is refused, and one of two
  rotations wins. `destroy` ends the session under the key it was rotated to as well, also next to a concurrent rotation,
  and no other session of the user. `atomic: false` leaves the races out: there, a request that overlaps can undo a logout or an update.
- `rateLimitStoreContract`: hits count from 1, `get` does not count, the window does not move with later hits and a new
  one opens after it. Concurrent hits all count; `atomic: false` accepts a store that loses some.

The package describes the interfaces structurally and does not depend on the packages that define them.

## License

MIT
