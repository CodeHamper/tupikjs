# @tupik/testing

In-process TestKit for **Tupik** apps: inject requests through `app.fetch` without opening a socket, and
assert route contracts (`schema.response`) and RFC 9457 problems. Web Standards only.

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
| `expectValid(schema, value)` / `expectType<T>(value)` | Runtime and compile-time assertions |
| `generateAccessTests(app, { principals: { owner, other, anonymous? }, fixtures })` | Cases "no principal gets 401" and, for `owner` routes, "the owner is served" / "another principal gets 403/404" |
| `fuzz(app, { principals?, fixtures?, foreignIds?, seed?, runs? })` / `formatFuzzReport` | Seeded hostile inputs per route: asserts no 5xx, no secret (or, to non-owners, health) field, no cross access, no prototype pollution |
| `tupik-fuzz <module>` (also `tupik fuzz`) | The fuzzer as a CLI (`--principals`, `--fixtures`, `--foreign-ids`, `--seed`, `--format json`) |
| `TestPrincipals` | `{ owner?, other?, anonymous? }`, each `{ headers?, cookies? }` |
| `storageContract({ create, elapse?, ttlMs? })` | Cases a key/value storage with optional TTL must pass (`get`, `set`, `delete`, `clear`, optional `keys`: the `Storage` of `@tupik/infra`) |
| `ttlStoreContract({ create, elapse?, ttlMs?, atomicAdd? })` | Cases a TTL store must pass (`get`, `add`, `set`, `delete`: the `TtlStore` of `@tupik/middleware`), including a single winner for concurrent `add` |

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

### Contract suites for adapters

When you write an adapter for one of the storage interfaces (over Redis, a SQL table, a remote key/value service),
run the contract against it. Each function returns cases to register with your test runner; a case creates its own
adapter and rejects with a message that names the rule and what the adapter answered.

```ts
import { storageContract, ttlStoreContract } from '@tupik/testing';

// The adapter takes a clock: expiry is checked without waiting.
for (const c of storageContract({ create: (now) => new MyStorage({ now }) })) it(c.name, c.run);

// The backend has its own clock: really wait, with a short TTL.
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
for (const c of ttlStoreContract({ create: () => new MyRedisTtlStore(client), elapse: sleep, ttlMs: 200 })) it(c.name, c.run);
```

- `create(now)` must return a new, empty adapter each time (a fresh table, a unique key prefix).
- `ttlMs` (default 1000) is an even integer `>= 2`; a case lets `1.5 * ttlMs` pass at most, and checks entries at half
  the TTL and after it, never at the exact instant of expiry.
- `storageContract`: a missing key reads as `undefined`, values come back equal, `delete` answers whether a live
  entry was removed, an entry without `ttlMs` does not expire, one with `ttlMs` does, `set` replaces the expiry along
  with the value, `clear` empties the storage, and `keys()` (when the adapter has it) lists live keys by prefix.
- `ttlStoreContract`: `add` stores only on an absent or expired key, answers whether it stored and neither replaces
  nor extends a live value; `set` replaces the value and starts a new TTL; `delete` on a missing key is not an error;
  several concurrent `add` calls for one key have exactly one winner. `atomicAdd: false` leaves that last case out for
  a backend without a conditional write: such a store can run a request twice under `idempotency`.

The package describes the interfaces structurally and does not depend on the packages that define them.

## License

MIT
