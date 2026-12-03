# @tupik/core

## 1.4.1

### Patch Changes

- 42bea6e: JSON bodies on `@tupik/node` and `@tupik/uws` are read once instead of through a tee: `NodeRequest` implements the
  engine's read-once hook and keeps the bytes for later `text()`, `json()`, `body` and `clone()`. Measured with
  autocannon (64 connections) on a validated JSON POST: `@tupik/uws` went from about 15k to 24k requests per second,
  `@tupik/node` from about 10k to 13k.

## 1.4.0

### Minor Changes

- 55211e9: New `edgeCache` middleware: the Workers Cache API (`caches.default`) for public reads, decided by what each route
  declares. Only `GET`s of `access: 'public'` routes without authentication and without `pii`, `health` or `secret`
  response fields, from requests without `authorization` or `cookie`, are served from or stored in the cache; 200s are
  stored with `s-maxage` through `waitUntil` and a hit answers with the app's own `cache-control`.
  `@tupik/core` exports `getRouteMeta(ctx)`, the matched route's meta for middleware.
  `@tupik/edge` documents D1 read replicas (Sessions API) and Smart Placement.

## 1.3.0

### Patch Changes

- 83882d9: JSON bodies of native requests (Cloudflare Workers, Deno, Bun) are read once instead of through a tee, with the
  runtime's own reader when the length is declared, and `ctx.req` stays readable from the same bytes (`text`,
  `json`, `arrayBuffer`, `bytes`, `blob`, `body`, `clone`). Measured on local workerd: a validated JSON POST went
  from about 93 to 62 µs per request.

## 1.2.1

## 1.2.0

### Patch Changes

- Cheaper type checking for typed apps and clients, same inferred types. With 500 routes whose handlers return object
  literals (`node benchmarks/types/run.mjs --handler object`) the check drops from 120,515 to 101,500 instantiations,
  and every further typed client call costs about 2.5k instead of 6k to 15k.

  - `@tupik/core`: a handler that returns a plain object literal gets its output type from one check instead of
    `Awaited` plus the `Response`/`void` tests; every other result (promises, `Response`, `void`, `never`, `any`,
    interfaces) still takes the general rule.
  - `@tupik/client`: `AppRoutes` reads `~routes` by indexed access instead of `infer` (one walk of the route union
    less), and each typed method looks paths up in a map built from that method's routes only, so a call no longer
    walks the routes of every method. `MethodRoutes` and `TypedClient` keep their types.

  `@tupik/core`'s published JavaScript no longer carries source comments (they stay in the `.d.ts`), which takes the
  bundle from 18,311 to 16,647 B gzip. The code itself is unchanged.

## 1.1.0

## 1.0.0

### Major Changes

- First stable release, published on npm together with every `@tupik/*` package and `create-tupik`. The changes since 0.2.1 are summarized in the [root changelog](https://github.com/CodeHamper/tupikjs/blob/main/CHANGELOG.md#100-2026-12-02).

## 0.2.1

## 0.2.0

### Minor Changes

- 79660a8: OpenAPI now emits one response per declared status and ships a `tupik-contract` CLI (`./cli` export) to snapshot and diff the route contract.
  Testing adds `expectValid`, `expectProblem`, `expectContract` and `expectType` assertions.
  Core adds the `InferSchemaOutput` type and a variadic `register(a, b, ...)` that registers several modules in one call.
- 40b0a71: `ModuleBuilder` verbs (`get`/`post`/`put`/`delete`/`patch`/`head`/`options`/`route`) read the module's accumulated route union through an inferred `this` parameter instead of the class type parameter, so N verbs chained on one module stay linear in type-checking cost when handlers return object literals (500 routes, app-only: 283,667 → 26,287 instantiations; `ctx.json` handlers 81,206 → 32,496). Runtime behaviour is unchanged; route typing is unchanged for calls without explicit type arguments (handler outputs and the typed client's `data` infer exactly as before).

  Passing explicit type arguments to a verb on a module that already carries routes is now a compile error (TS2684), because the receiver's union is read from `this` and a type-argument list cannot supply it:

  ```ts
  createModule("/api")
    .get("/a", { handler: () => ({ a: 1 }) })
    .get<"/b">("/b", { handler: () => ({ b: 2 }) }); // TS2684: this context is not assignable
  ```

  Workaround: call the verb without type arguments (inference is exact in the normal case), or annotate the receiver/handler at its declaration instead of the call site. Before this change the explicit form compiled and kept the union.

- a1417fa: `TupikApp.register` reads the accumulated route union through an inferred `this` parameter instead of the class type parameter, so chained `register(...)` calls stay linear in type-checking cost when handlers return object literals (500 routes: 286,069 → 34,204 instantiations app-side; `ctx.json` handlers 43,774 → 41,409). Runtime behaviour is unchanged; route typing is unchanged for calls without explicit type arguments.

  Passing explicit type arguments to `register` on an app that already carries routes is now a compile error (TS2684), because the receiver's union is read from `this`:

  ```ts
  createApp()
    .register(createModule("/a").get("/", { handler: () => "a" }))
    .register<RoutesOfB, "/b">(b); // TS2684: this context is not assignable
  ```

  Workaround: call `register` without type arguments (inference is exact in the normal case), or declare the module's types where the module is created (`createModule<Deps, '/b'>('/b')` / an annotated module variable) instead of at the `register` call. Before this change the explicit form compiled and kept the union.

### Patch Changes

- 29c40e1: Every package now ships a README, its own MIT `LICENSE` file and npm metadata (`description`, `keywords`, `homepage`, `repository` with `directory`, `bugs`). `create-tupik` no longer declares an `exports` entry: it is a CLI-only package (`bin`), and importing it used to execute the CLI.
