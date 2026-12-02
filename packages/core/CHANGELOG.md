# @tupik/core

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
