# @tupik/openapi

## 1.10.0

### Minor Changes

- fe32df2: Add `tupik scan <module>`, a single security gate that runs the route audit, `tupik-lint` (the `security` preset by default), the strict data map check (`--data-map-config`) and the contract baseline, with text, versioned JSON and combined SARIF output. The audit gains two rules: `sensitive-data-in-query` (personal data in the query string) and `public-write` (public state-changing routes), both accepting `acceptAudit` with a reason.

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

- 60c22c6: `tupik routes` lists every route with its access rule, auth level, sensitive data and tags, and `tupik request` calls the app in process (no server, no port) and prints `{ status, headers, body }` as JSON. New projects get `npm run routes` and `npm run request`, and their AGENTS.md tells agents to use them. A module written `src/app.ts` (as the generated scripts do) now loads as a file instead of failing as a package name.
- Updated dependencies [60c22c6]
  - @tupik/core@1.5.6

## 1.5.5

### Patch Changes

- Updated dependencies [d114484]
  - @tupik/core@1.5.5

## 1.5.4

### Patch Changes

- 8f296cb: The `tupik` and `tupik-contract` commands now reject an option they do not take with a usage error (exit 2). A misspelled flag such as `--fail-on-braking` or `--stict`, or a flag of another command, used to be ignored, so a CI gate could pass without checking anything. The new `assertKnownOptions` helper in `@tupik/openapi/cli` lets other `tupik-<command>` binaries do the same.
  
  The `id-without-owner` audit rule now also reads named wildcard segments (`/docs/*docId`), which it used to skip.
  
  The data map Markdown folds every line break (including a lone carriage return) inside a cell and escapes the route cell, so config text can no longer break a table row.
  
  A field classified as `secret` no longer carries its `default`, `examples` or `example` values into the generated OpenAPI document, so a sample secret is not published with the spec.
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

### Minor Changes

- 26eb247: Second review of the client and the OpenAPI helpers:
  
  - `@tupik/client`: a `*name` or bare `*` wildcard in a path is interpolated from `params`, encoded per segment; `.` and `..` segments and missing params throw. Inherited object members (`params.toString`) are not read as values.
  - `@tupik/client`: a retry whose failed response body cannot be cancelled still retries.
  - `@tupik/client`: `GET` and `HEAD` calls take no `body` in the types, matching the runtime.
  - `@tupik/client`: WebSocket reconnect: a listener that throws no longer skips the reconnect, a duplicate `close` no longer leaves a timer that reopens the socket after `close()`, and delays are validated (NaN and negative throw `RangeError`) and floored at 100 ms, as SSE already was.
  - `@tupik/client`: `connectSse` validates `reconnect.delayMs` and `maxAttempts` the same way.
  - `@tupik/client`: `streamSse` accepts CR-only and CRLF line endings (a CRLF split across chunks counts once), and `id`/`retry` persist across the events that follow them, as the WHATWG spec requires. Events carry the last `id` and `retry` seen.
  - `@tupik/openapi`: `snapshotContract` records a route that inherits the document-level security as `(inherited)` instead of `[]`, and `[]` only for no auth. The diff no longer reports a change against a snapshot taken without a resolver. Baselines taken before this change show one `security-changed` for each inherited route: regenerate them once.
  - `@tupik/openapi`: `buildDataMap` reports config keys (`METHOD /path`) that match no route as `unmatchedConfig`, shown in the Markdown and JSON report.

### Patch Changes

- 26eb247: Review fixes. `@tupik/client`: `connectSse` releases the response body before it throws on an HTTP error or a non event-stream response; a `retry:` value is honoured only when it is all digits and reconnect delays are kept between 100 ms and the timer maximum (a `retry: 0` no longer busy-loops); a throwing WebSocket constructor during reconnect is reported to `error` listeners and retried instead of crashing the process; a body passed to `GET` or `HEAD` is refused instead of silently dropped. `@tupik/openapi`: named wildcards (`/files/*path`) become `{path}` path parameters; `Accept`, `Content-Type` and `Authorization` are no longer emitted as header parameters; public routes declare `security: []`, so the document-level requirement does not reach them; `defineSubjectRequests` refuses `access: { auth: 'optional' }`; `parseDataMapConfig` rejects `routes` keys that are not `METHOD /path`; CLI errors and usage go to stderr (new `stderr` option, default `console.error`) so stdout stays clean for piped output.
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

- @tupik/core@0.2.1

## 0.2.0

### Minor Changes

- 79660a8: OpenAPI now emits one response per declared status and ships a `tupik-contract` CLI (`./cli` export) to snapshot and diff the route contract.
  Testing adds `expectValid`, `expectProblem`, `expectContract` and `expectType` assertions.
  Core adds the `InferSchemaOutput` type and a variadic `register(a, b, ...)` that registers several modules in one call.

### Patch Changes

- 29c40e1: Every package now ships a README, its own MIT `LICENSE` file and npm metadata (`description`, `keywords`, `homepage`, `repository` with `directory`, `bugs`). `create-tupik` no longer declares an `exports` entry: it is a CLI-only package (`bin`), and importing it used to execute the CLI.
- Updated dependencies [79660a8]
- Updated dependencies [40b0a71]
- Updated dependencies [29c40e1]
- Updated dependencies [a1417fa]
  - @tupik/core@0.2.0
