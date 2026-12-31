# @tupik/client

## 1.25.5

### Patch Changes

- @tupik/core@1.25.5

## 1.25.4

### Patch Changes

- @tupik/core@1.25.4

## 1.25.3

### Patch Changes

- @tupik/core@1.25.3

## 1.25.2

### Patch Changes

- @tupik/core@1.25.2

## 1.25.1

### Patch Changes

- Updated dependencies [a94d29b]
  - @tupik/core@1.25.1

## 1.25.0

### Minor Changes

- c9a9ee5: Add `retry.onRetry`, an observer called once before each scheduled retry (never after the final attempt) with a
  `RetryInfo`: the 1-based `attempt`, the `delayMs` wait, the response `status` when one came back, or the `error` of a
  network failure. An error thrown by the observer, or a rejected promise it returns, is ignored, so it cannot change the
  request. Without `onRetry` the retry behavior is unchanged.

### Patch Changes

- @tupik/core@1.25.0

## 1.24.12

### Patch Changes

- @tupik/core@1.24.12

## 1.24.11

### Patch Changes

- Updated dependencies [0fb08e5]
  - @tupik/core@1.24.11

## 1.24.10

### Patch Changes

- Updated dependencies [7b748ec]
  - @tupik/core@1.24.10

## 1.24.9

### Patch Changes

- Updated dependencies [338a4d8]
  - @tupik/core@1.24.9

## 1.24.8

### Patch Changes

- @tupik/core@1.24.8

## 1.24.7

### Patch Changes

- @tupik/core@1.24.7

## 1.24.6

### Patch Changes

- Updated dependencies [3ce83d2]
  - @tupik/core@1.24.6

## 1.24.5

### Patch Changes

- @tupik/core@1.24.5

## 1.24.4

### Patch Changes

- @tupik/core@1.24.4

## 1.24.3

### Patch Changes

- @tupik/core@1.24.3

## 1.24.2

### Patch Changes

- @tupik/core@1.24.2

## 1.24.1

### Patch Changes

- @tupik/core@1.24.1

## 1.24.0

### Patch Changes

- @tupik/core@1.24.0

## 1.23.1

### Patch Changes

- @tupik/core@1.23.1

## 1.23.0

### Patch Changes

- @tupik/core@1.23.0

## 1.22.3

### Patch Changes

- @tupik/core@1.22.3

## 1.22.2

### Patch Changes

- @tupik/core@1.22.2

## 1.22.1

### Patch Changes

- @tupik/core@1.22.1

## 1.22.0

### Patch Changes

- @tupik/core@1.22.0

## 1.21.0

### Patch Changes

- Updated dependencies [c5fbe39]
  - @tupik/core@1.21.0

## 1.20.0

### Patch Changes

- Updated dependencies [bc90904]
- Updated dependencies [bc90904]
- Updated dependencies [bc90904]
  - @tupik/core@1.20.0

## 1.19.0

### Patch Changes

- @tupik/core@1.19.0

## 1.18.1

### Patch Changes

- a2f97f0: `timeout` and `signal` of the client, and `signal` of `connectSse`, always end the call. Before, a garbage collection
  while the call was waiting for the response, or reading its body, could drop the link between the signal and the request:
  the timeout or the abort was then lost and the call stayed pending for as long as the server kept the connection open.
- @tupik/core@1.18.1

## 1.18.0

### Patch Changes

- Updated dependencies [6b1debb]
  - @tupik/core@1.18.0

## 1.17.0

### Patch Changes

- @tupik/core@1.17.0

## 1.16.0

### Patch Changes

- Updated dependencies [5d43ef6]
  - @tupik/core@1.16.0

## 1.15.0

### Patch Changes

- Updated dependencies [d1e30cf]
- Updated dependencies [d1e30cf]
  - @tupik/core@1.15.0

## 1.14.0

### Patch Changes

- Updated dependencies [9558b88]
  - @tupik/core@1.14.0

## 1.13.0

### Patch Changes

- 4034d5e: The type of `error.code` on a typed call has the codes the engine sends. `VALIDATION_ERROR`, which every app answers when a
  schema refuses the input, was missing, so comparing with it did not compile. The union also has the codes that become
  problems with `createApp({ errorFormat: 'problem' })` (`INVALID_BODY`, `PAYLOAD_TOO_LARGE`, `UNSUPPORTED_MEDIA_TYPE`...). New
  exported type: `EngineProblemCode`. Nothing changes at runtime. A `switch` over `error.code` that ends in a `never` check has
  to handle the new codes, which could already arrive.
- ac324a1: READMEs checked against the code. The usage examples of `@tupik/core`, `@tupik/middleware`, `@tupik/node`, `@tupik/uws`
  and `@tupik/testing` compile in strict mode. New in the text: every `createApp` option, the timeouts and retries of
  `@tupik/client`, `create-tupik --example`, and how npm, pnpm and bun pass flags to `create-tupik`. The rule links that
  `tupik-lint` writes in SARIF (`helpUri`) now reach the section of the rule. No code changed.
- Updated dependencies [ac324a1]
  - @tupik/core@1.13.0

## 1.12.1

### Patch Changes

- @tupik/core@1.12.1

## 1.12.0

### Patch Changes

- @tupik/core@1.12.0

## 1.11.0

### Patch Changes

- ffc0d09: A route param without a value stops the call before any request is sent. Previously a route called without `params` (`client.get('/users/:id')`) sent the literal `/users/:id`, and `null` or `''` produced an empty segment. Now `undefined`, `null` and `''` (plain or wildcard params) throw `Missing route param: <name> (<METHOD> <path>): <reason>`, naming the param, the method and the route. The `Missing route param` prefix of the earlier message is kept.
- ffc0d09: WebSocket reconnects back off for an accept-then-close server. The attempt count used to start over on every `open`, so a server that accepted and closed at once got a reconnect every `baseDelayMs` (500 ms by default) forever. Now the count starts over only after the connection has stayed open for 5 s; until then each attempt doubles the delay up to `maxDelayMs`, and `maxAttempts` counts those attempts too. Options and defaults are unchanged.
- Updated dependencies [ffc0d09]
- Updated dependencies [ffc0d09]
- Updated dependencies [ffc0d09]
- Updated dependencies [ffc0d09]
- Updated dependencies [ffc0d09]
  - @tupik/core@1.11.0

## 1.10.0

### Patch Changes

- @tupik/core@1.10.0

## 1.9.0

### Patch Changes

- @tupik/core@1.9.0

## 1.8.0

### Patch Changes

- @tupik/core@1.8.0

## 1.7.0

### Patch Changes

- @tupik/core@1.7.0

## 1.6.0

### Patch Changes

- @tupik/core@1.6.0

## 1.5.7

### Patch Changes

- @tupik/core@1.5.7

## 1.5.6

### Patch Changes

- Updated dependencies [60c22c6]
  - @tupik/core@1.5.6

## 1.5.5

### Patch Changes

- Updated dependencies [d114484]
  - @tupik/core@1.5.5

## 1.5.4

### Patch Changes

- Updated dependencies [6a0383f]
  - @tupik/core@1.5.4

## 1.5.3

### Patch Changes

- @tupik/core@1.5.3

## 1.5.2

### Patch Changes

- @tupik/core@1.5.2

## 1.5.1

### Patch Changes

- @tupik/core@1.5.1

## 1.5.0

### Patch Changes

- 26eb247: Review fixes. `@tupik/client`: `connectSse` releases the response body before it throws on an HTTP error or a non event-stream response; a `retry:` value is honoured only when it is all digits and reconnect delays are kept between 100 ms and the timer maximum (a `retry: 0` no longer busy-loops); a throwing WebSocket constructor during reconnect is reported to `error` listeners and retried instead of crashing the process; a body passed to `GET` or `HEAD` is refused instead of silently dropped. `@tupik/openapi`: named wildcards (`/files/*path`) become `{path}` path parameters; `Accept`, `Content-Type` and `Authorization` are no longer emitted as header parameters; public routes declare `security: []`, so the document-level requirement does not reach them; `defineSubjectRequests` refuses `access: { auth: 'optional' }`; `parseDataMapConfig` rejects `routes` keys that are not `METHOD /path`; CLI errors and usage go to stderr (new `stderr` option, default `console.error`) so stdout stays clean for piped output.
- 26eb247: Second review of the client and the OpenAPI helpers:
  
  - `@tupik/client`: a `*name` or bare `*` wildcard in a path is interpolated from `params`, encoded per segment; `.` and `..` segments and missing params throw. Inherited object members (`params.toString`) are not read as values.
  - `@tupik/client`: a retry whose failed response body cannot be cancelled still retries.
  - `@tupik/client`: `GET` and `HEAD` calls take no `body` in the types, matching the runtime.
  - `@tupik/client`: WebSocket reconnect: a listener that throws no longer skips the reconnect, a duplicate `close` no longer leaves a timer that reopens the socket after `close()`, and delays are validated (NaN and negative throw `RangeError`) and floored at 100 ms, as SSE already was.
  - `@tupik/client`: `connectSse` validates `reconnect.delayMs` and `maxAttempts` the same way.
  - `@tupik/client`: `streamSse` accepts CR-only and CRLF line endings (a CRLF split across chunks counts once), and `id`/`retry` persist across the events that follow them, as the WHATWG spec requires. Events carry the last `id` and `retry` seen.
  - `@tupik/openapi`: `snapshotContract` records a route that inherits the document-level security as `(inherited)` instead of `[]`, and `[]` only for no auth. The diff no longer reports a change against a snapshot taken without a resolver. Baselines taken before this change show one `security-changed` for each inherited route: regenerate them once.
  - `@tupik/openapi`: `buildDataMap` reports config keys (`METHOD /path`) that match no route as `unmatchedConfig`, shown in the Markdown and JSON report.
- Updated dependencies [26eb247]
- Updated dependencies [26eb247]
- Updated dependencies [26eb247]
- Updated dependencies [26eb247]
- Updated dependencies [26eb247]
  - @tupik/core@1.5.0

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
