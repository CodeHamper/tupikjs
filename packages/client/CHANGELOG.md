# @tupik/client

## 1.4.1

### Patch Changes

- Updated dependencies [42bea6e]
  - @tupik/core@1.4.1

## 1.4.0

### Patch Changes

- Updated dependencies [55211e9]
  - @tupik/core@1.4.0

## 1.3.0

### Patch Changes

- Updated dependencies [83882d9]
  - @tupik/core@1.3.0

## 1.2.1

### Patch Changes

- @tupik/core@1.2.1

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

- Updated dependencies
  - @tupik/core@1.2.0

## 1.1.0

### Patch Changes

- @tupik/core@1.1.0

## 1.0.0

### Major Changes

- First stable release, published on npm together with every `@tupik/*` package and `create-tupik`. The changes since 0.2.1 are summarized in the [root changelog](https://github.com/CodeHamper/tupikjs/blob/main/CHANGELOG.md#100-2026-12-02).

## 0.2.1

### Patch Changes

- 1c31e6f: Fix: route params were interpolated on the full URL, so a `baseUrl` with a port (`http://localhost:3000`) failed every call that passed `params` with `Missing route param: 3000`. Params are now interpolated in the route path only, before it is joined to `baseUrl`.
  - @tupik/core@0.2.1

## 0.2.0

### Minor Changes

- 79660a8: OpenAPI now emits one response per declared status and ships a `tupik-contract` CLI (`./cli` export) to snapshot and diff the route contract.
  Testing adds `expectValid`, `expectProblem`, `expectContract` and `expectType` assertions.
  Core adds the `InferSchemaOutput` type and a variadic `register(a, b, ...)` that registers several modules in one call.

### Patch Changes

- 5874fc4: The typed client resolves each HTTP method through a precomputed path-keyed map (new exported helper type `MethodRoutes`), cutting its compile-time cost by ~16% at 500 routes. Runtime and the public call signatures are unchanged.
- 29c40e1: Every package now ships a README, its own MIT `LICENSE` file and npm metadata (`description`, `keywords`, `homepage`, `repository` with `directory`, `bugs`). `create-tupik` no longer declares an `exports` entry: it is a CLI-only package (`bin`), and importing it used to execute the CLI.
- Updated dependencies [79660a8]
- Updated dependencies [40b0a71]
- Updated dependencies [29c40e1]
- Updated dependencies [a1417fa]
  - @tupik/core@0.2.0
