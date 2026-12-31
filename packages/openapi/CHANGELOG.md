# @tupik/openapi

## 1.25.5

### Patch Changes

- @tupik/core@1.25.5

## 1.25.4

### Patch Changes

- @tupik/core@1.25.4

## 1.25.3

### Patch Changes

- ccbc298: Trim leading and trailing slashes with linear index scans instead of regular expressions. Inputs with long runs of slashes (a lint directory pattern, an update server URL, the `tupik` CLI working directory, `llms.base`, image `variants`, the `cloudflareImages` origin and source, and the test app `baseUrl`) are now trimmed in linear time. Security hardening flagged by static analysis; no behavior change.
- @tupik/core@1.25.3

## 1.25.2

### Patch Changes

- @tupik/core@1.25.2

## 1.25.1

### Patch Changes

- Updated dependencies [a94d29b]
  - @tupik/core@1.25.1

## 1.25.0

### Patch Changes

- @tupik/core@1.25.0

## 1.24.12

### Patch Changes

- @tupik/core@1.24.12

## 1.24.11

### Patch Changes

- 0fb08e5: `generateOpenApiDocument` now throws when `securitySchemes` has several entries, no `securityScheme` is set and a
  route takes its security from `access` and the document has no `security`, instead of leaving that route without
  `security` (which documented it as anonymous). With a document-level `security`, that route still gets no `security`
  of its own and inherits it. With no scheme at all, routes still get no `security`, and an unknown `securityScheme` is
  still rejected. A public route (`auth: 'none'`) now always gets `security: []`: `routeSecurity` overrides what `access`
  derives but can no longer add a requirement to a public route, so a public route whose custom `routeSecurity` returned
  a requirement before now gets `[]` instead. `snapshotContract` records security by the same rule.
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

- 8a1b4aa: Escape backslashes before pipes in Markdown table cells of the personal data map, so values containing `\` or `\|` keep their columns aligned.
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

### Minor Changes

- d1e30cf: `tupik contract check` notices a field that changed type. `string` to `integer` was reported as `no changes`, in requests
  and in responses.
  
  - New change `type-changed`, for example `BREAKING type-changed GET /users/:id (response.200.id: string -> integer)`. In a request it
    is breaking when a type is no longer accepted. In a response it is breaking when another type takes its place, and a
    warning when a type is added (a field that can now be `null`).
  - The snapshot stays at version 2 and records `types` for each schema. Older baselines are read as before and types are not
    compared with them: write the baseline again with `tupik contract snapshot` to start.
  - Limits such as `maxLength` and `minimum` are still not compared.
  
  `tupik contract check --format json` prints `{ version, status, changes, weakenings }`. The exit codes are the same.
- d1e30cf: `generateOpenApiDocument` writes OpenAPI 3.2 with `openapiVersion: '3.2.0'`. The default stays 3.1.0, and so does the type of
  the default document.
  
  The new `eventStream` option gives the schema of the events of a route that answers `text/event-stream`. In 3.2 each event is
  described with `itemSchema`; in 3.1 the response says it is an event stream of text, where it used to say only that it
  succeeds.

### Patch Changes

- Updated dependencies [d1e30cf]
- Updated dependencies [d1e30cf]
  - @tupik/core@1.15.0

## 1.14.0

### Minor Changes

- 9558b88: `tupik contract check` reports the protections that got weaker than the baseline, and `--fail-on-weakening` makes them
  fail. Changing `owner` to `'public'` or removing the `secret` class of a field breaks no client, so
  `--fail-on-breaking` let both pass.
  
  - One `WEAKENED` line for each: a looser access rule, a field that stays and loses or lowers its data class, a request
    part without its schema, a route without its response schema, a response whose undeclared fields are not cut any
    more, a rate limit that is gone. A removed route, a removed field and a stricter rule are not reported.
  - `tupik audit` and `tupik scan` with `--baseline` have the new rule `security-weakened` (warning) and take
    `--fail-on-weakening` too. A run with `--fail-on warning` can now fail on a removed data class.
  - New exports: `detectWeakenings`, `formatWeakenings`, `hasWeakenings`, the types `ContractWeakening` and
    `ContractWeakeningKind`, and the `rateLimitTag` option of `snapshotContract`.
  - The snapshot stays at version 2 and also records `unshaped`, `rateLimited` and, for schemas without a JSON Schema,
    `fields`. Older baselines, version 1 included, are read as before and the facts they lack are not compared. Write the
    baseline again with `tupik contract snapshot` to cover the rate limit and the response shaping.
  
  Without the flag, exit codes do not change and `--fail-on-breaking` means what it meant.

### Patch Changes

- Updated dependencies [9558b88]
  - @tupik/core@1.14.0

## 1.13.0

### Minor Changes

- f93bb44: The contract snapshot records the error codes each route declares (`errors: ['EMAIL_TAKEN:409']`), and the diff compares
  them: a code that is gone (`error-removed`) or answers another status (`error-status-changed`) is breaking, and a new one
  (`error-added`) is a warning. `tupik contract check` and `tupik audit --baseline` report them like the other changes.
  
  The snapshot stays at version 2. A baseline written before this change has no codes, so nothing is reported for them
  until you write it again with `tupik contract snapshot`.

### Patch Changes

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

### Minor Changes

- ffc0d09: `acceptAudit(rule, reason, scope?)` accepts a finding for part of a route's data only. `scope` takes `classes`
  (`'pii'`, `'health'`) and `fields` (the paths the report shows, such as `body.email` or
  `response.200.profile.diagnosis`), and a field is covered when it matches every dimension given:
  
  ```ts
  tags: [acceptAudit('public-sensitive-data', 'sign-up needs the e-mail', { classes: ['pii'], fields: ['body.email'] })]
  ```
  
  When the route later gains a field outside the scope, the finding reopens at its original severity and the message names
  the field the acceptance does not cover. Scopes apply to `public-sensitive-data`, `sensitive-data` and
  `sensitive-data-in-query`; `acceptAudit` throws for a scope on another rule. The scope is part of the route tag, so the
  JSON report has an `acceptedScope` field, the text report prints `accepted: <reason> (scope: ...)`, and SARIF puts the
  scope in the suppression justification.
  
  The unscoped form is unchanged: `acceptAudit(rule, reason)` still covers the whole finding, including fields added
  later. Use a scope for `pii` and `health` findings.
- ffc0d09: The audit has two new rules, both warnings, so `tupik audit`, `tupik scan` and `auditApp` report more findings than before.
  
  - `idempotency-without-principal` (warning): an authenticated route whose `idempotency()` has no `principal` shares
    replayed responses between callers that send the same key. On a public route the finding is a note, because anyone can
    call that route anyway. `principal: false` states the decision and clears the finding; `acceptAudit` accepts it too.
  - `response-not-shaped` (warning): a declared response status whose schema has no field list is sent as is by the core
    (undeclared fields are not removed). `classify(schema, classes, { fields })`, a JSON Schema with properties, or a
    `schemaConverter` given to the audit clears it. A route that declares no response schema at all is a note, because the
    audit cannot tell whether its handler returns data.
  
  Upgrade note: a CI step that runs `tupik audit --fail-on warning` or `tupik scan --fail-on warning` can start to fail on
  these warnings. Either give the fields a shape, state the decision with `principal: false` or `acceptAudit`, or lower the
  gate to `error`. Responses that carry no body (1xx, 204, 205, 304) are not checked.
- ffc0d09: The contract snapshot now records what the JSON Schema of each slot says: property paths, required fields and enum
  values, for `body`, `query`, `params`, `headers` and each declared response status. Nested objects, array items and
  local `$ref`s are followed, and recursive references are expanded once per branch. Snapshots are version 2; version 1
  baselines still work, and a fact that a baseline does not record is not compared.
  
  `tupik-contract check` and `tupik scan --baseline` classify each direction. On the request side a new required field
  or a removed enum value is `breaking`; on the response side a removed field is `breaking`, and a new enum value is a
  warning. Three changes that used to pass silently are now breaking: a new required query parameter, a narrowed request
  enum and an optional nested field that becomes required.
  
  Upgrade note: the new facts appear once a baseline is regenerated (`tupik-contract snapshot`). Regenerate it in the same
  change that adds the new schema constraints, so the review shows them.

### Patch Changes

- Updated dependencies [ffc0d09]
- Updated dependencies [ffc0d09]
- Updated dependencies [ffc0d09]
- Updated dependencies [ffc0d09]
- Updated dependencies [ffc0d09]
  - @tupik/core@1.11.0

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
