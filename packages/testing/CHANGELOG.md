# @tupik/testing

## 1.25.5

### Patch Changes

- @tupik/core@1.25.5
  - @tupik/openapi@1.25.5

## 1.25.4

### Patch Changes

- 4c4b045: Replace two regular expressions flagged by static analysis with linear scans. `highlight` now finds the `(` that marks a function call by skipping whitespace with a character loop (the same characters `\s` matches) instead of a sticky regex. The visible page text that `expectFormErrors` reads now drops comments, `script`, `style` and `template` elements and tags with index scans instead of a lazy regex chain with a backreference, so markup with many unclosed openers is read in linear time. Security hardening; the output is unchanged for every input.
- @tupik/core@1.25.4
  - @tupik/openapi@1.25.4

## 1.25.3

### Patch Changes

- ccbc298: Trim leading and trailing slashes with linear index scans instead of regular expressions. Inputs with long runs of slashes (a lint directory pattern, an update server URL, the `tupik` CLI working directory, `llms.base`, image `variants`, the `cloudflareImages` origin and source, and the test app `baseUrl`) are now trimmed in linear time. Security hardening flagged by static analysis; no behavior change.
- Updated dependencies [ccbc298]
  - @tupik/openapi@1.25.3
  - @tupik/core@1.25.3

## 1.25.2

### Patch Changes

- @tupik/core@1.25.2
  - @tupik/openapi@1.25.2

## 1.25.1

### Patch Changes

- Updated dependencies [a94d29b]
  - @tupik/core@1.25.1
  - @tupik/openapi@1.25.1

## 1.25.0

### Patch Changes

- @tupik/core@1.25.0
  - @tupik/openapi@1.25.0

## 1.24.12

### Patch Changes

- @tupik/core@1.24.12
  - @tupik/openapi@1.24.12

## 1.24.11

### Patch Changes

- Updated dependencies [0fb08e5]
- Updated dependencies [0fb08e5]
  - @tupik/core@1.24.11
  - @tupik/openapi@1.24.11

## 1.24.10

### Patch Changes

- Updated dependencies [7b748ec]
  - @tupik/core@1.24.10
  - @tupik/openapi@1.24.10

## 1.24.9

### Patch Changes

- Updated dependencies [338a4d8]
  - @tupik/core@1.24.9
  - @tupik/openapi@1.24.9

## 1.24.8

### Patch Changes

- @tupik/core@1.24.8
  - @tupik/openapi@1.24.8

## 1.24.7

### Patch Changes

- Updated dependencies [8a1b4aa]
  - @tupik/openapi@1.24.7
  - @tupik/core@1.24.7

## 1.24.6

### Patch Changes

- Updated dependencies [3ce83d2]
  - @tupik/core@1.24.6
  - @tupik/openapi@1.24.6

## 1.24.5

### Patch Changes

- @tupik/core@1.24.5
  - @tupik/openapi@1.24.5

## 1.24.4

### Patch Changes

- @tupik/core@1.24.4
  - @tupik/openapi@1.24.4

## 1.24.3

### Patch Changes

- @tupik/core@1.24.3
  - @tupik/openapi@1.24.3

## 1.24.2

### Patch Changes

- @tupik/core@1.24.2
  - @tupik/openapi@1.24.2

## 1.24.1

### Patch Changes

- @tupik/core@1.24.1
  - @tupik/openapi@1.24.1

## 1.24.0

### Patch Changes

- @tupik/core@1.24.0
  - @tupik/openapi@1.24.0

## 1.23.1

### Patch Changes

- @tupik/core@1.23.1
  - @tupik/openapi@1.23.1

## 1.23.0

### Patch Changes

- @tupik/core@1.23.0
  - @tupik/openapi@1.23.0

## 1.22.3

### Patch Changes

- 42e8699: The store contracts tolerate a slow machine when `elapse` really waits. An entry that has to be live is now read at least half a `ttlMs` before it expires (it was a quarter in some cases), and the cases of `ttlStoreContract` that do not look at the expiry use a long TTL. `ttlStoreContract` also notices a refused `add` that extends the stored value when the waits run late. With real waits, use a `ttlMs` of a few seconds: half of it is the slack. The longest case now waits `3 * ttlMs` in all (it was `2.5 * ttlMs`), so give the tests a timeout above that: with `ttlMs: 2000` it waits 6 s, more than the 5 s default of Vitest.
- @tupik/core@1.22.3
  - @tupik/openapi@1.22.3

## 1.22.2

### Patch Changes

- @tupik/core@1.22.2
  - @tupik/openapi@1.22.2

## 1.22.1

### Patch Changes

- @tupik/core@1.22.1
  - @tupik/openapi@1.22.1

## 1.22.0

### Patch Changes

- @tupik/core@1.22.0
  - @tupik/openapi@1.22.0

## 1.21.0

### Patch Changes

- Updated dependencies [c5fbe39]
  - @tupik/core@1.21.0
  - @tupik/openapi@1.21.0

## 1.20.0

### Patch Changes

- Updated dependencies [bc90904]
- Updated dependencies [bc90904]
- Updated dependencies [bc90904]
  - @tupik/core@1.20.0
  - @tupik/openapi@1.20.0

## 1.19.0

### Minor Changes

- ebcba03: `sessionStoreContract` covers the optional `destroy(key, record)` of a session store: it ends the session also under the
  key it was rotated to, next to a concurrent rotation too, and no other session of the user. A store without `destroy`
  passes as before.

### Patch Changes

- @tupik/core@1.19.0
  - @tupik/openapi@1.19.0

## 1.18.1

### Patch Changes

- @tupik/core@1.18.1
  - @tupik/openapi@1.18.1

## 1.18.0

### Patch Changes

- Updated dependencies [6b1debb]
  - @tupik/core@1.18.0
  - @tupik/openapi@1.18.0

## 1.17.0

### Minor Changes

- 008fe0b: `sessionStoreContract` covers the optional `rotate(key, newKey)` of a session store: the record moves with its user and
  its expiry, a concurrent `touch` moves along or is refused, one of two rotations wins, and `deleteByUser` leaves no
  session behind. A store without `rotate` passes as before.

### Patch Changes

- @tupik/core@1.17.0
  - @tupik/openapi@1.17.0

## 1.16.0

### Minor Changes

- a628dc5: New contract suites for store adapters: `sessionStoreContract` and `rateLimitStoreContract`, next to `ttlStoreContract`.
  They cover what `session` and `rateLimit` of `@tupik/middleware` rely on: a revoked session never comes back, a renewal
  never undoes an update, a window does not move with its hits, and concurrent hits all count. `atomic: false` leaves the
  races out for a backend without a conditional write.
  
  `ttlStoreContract` has new cases: concurrent `add` on an expired key, concurrent `setIf`, `setIf` against `deleteIf`,
  text with NUL and quotes, and keys that differ only in case or punctuation. An adapter that breaks one of these rules
  passed before and fails now.

### Patch Changes

- Updated dependencies [5d43ef6]
  - @tupik/core@1.16.0
  - @tupik/openapi@1.16.0

## 1.15.0

### Patch Changes

- Updated dependencies [d1e30cf]
- Updated dependencies [d1e30cf]
- Updated dependencies [d1e30cf]
- Updated dependencies [d1e30cf]
  - @tupik/openapi@1.15.0
  - @tupik/core@1.15.0

## 1.14.0

### Patch Changes

- Updated dependencies [9558b88]
- Updated dependencies [9558b88]
  - @tupik/openapi@1.14.0
  - @tupik/core@1.14.0

## 1.13.0

### Minor Changes

- f93bb44: `fuzz` and `tupik fuzz` reduce each failing input and give a token that sends it again.
  
  - `FuzzFailure.minimal`: the smallest request found that still fails for the same reason (fewer fields, shorter
    strings, simpler numbers). The extra requests go out after all the cases, at most 200 per failure
    (`shrinkRuns`, `--shrink-runs`; `0` turns it off). A seed still generates the same cases.
  - `FuzzFailure.replay`: a `tf1_...` token for `fuzz(app, { replay })` or `tupik fuzz <module> --replay <token>`. It
    holds the route, the kind of principal and the input, never the headers or cookies of principals and fixtures.
  - `FuzzFailure.reproducible`: `false` when the request did not fail again by itself.
- f93bb44: - `createTestClock()`: a clock for the `now` option of stores and middleware. Rate limit windows and TTLs are tested
    with `clock.advance(60_000)` instead of a sleep.
  - `injectFaults(target, { increment: 3 })`: a store or client whose chosen calls fail, before the work or after it
    (`when: 'after'`), with a count of the calls made.
  - `ttlStoreContract` checks `setIf` and `deleteIf` when the store has them.

### Patch Changes

- ac324a1: READMEs checked against the code. The usage examples of `@tupik/core`, `@tupik/middleware`, `@tupik/node`, `@tupik/uws`
  and `@tupik/testing` compile in strict mode. New in the text: every `createApp` option, the timeouts and retries of
  `@tupik/client`, `create-tupik --example`, and how npm, pnpm and bun pass flags to `create-tupik`. The rule links that
  `tupik-lint` writes in SARIF (`helpUri`) now reach the section of the rule. No code changed.
- Updated dependencies [f93bb44]
- Updated dependencies [ac324a1]
  - @tupik/openapi@1.13.0
  - @tupik/core@1.13.0

## 1.12.1

### Patch Changes

- @tupik/core@1.12.1
  - @tupik/openapi@1.12.1

## 1.12.0

### Patch Changes

- @tupik/core@1.12.0
  - @tupik/openapi@1.12.0

## 1.11.0

### Patch Changes

- Updated dependencies [ffc0d09]
- Updated dependencies [ffc0d09]
- Updated dependencies [ffc0d09]
- Updated dependencies [ffc0d09]
- Updated dependencies [ffc0d09]
- Updated dependencies [ffc0d09]
- Updated dependencies [ffc0d09]
- Updated dependencies [ffc0d09]
  - @tupik/openapi@1.11.0
  - @tupik/core@1.11.0

## 1.10.0

### Patch Changes

- Updated dependencies [fe32df2]
  - @tupik/openapi@1.10.0
  - @tupik/core@1.10.0

## 1.9.0

### Patch Changes

- @tupik/core@1.9.0
  - @tupik/openapi@1.9.0

## 1.8.0

### Minor Changes

- 784f4c2: Test the forms of a `@tupik/pages` page without building the request by hand:
  
  - `createTestApp(app).submitForm(path, fields, { action?, multipart?, headers?, cookies?, query? })` posts a form as a browser does: urlencoded fields (multipart with a file or `multipart: true`), `accept: text/html`, the `origin` of the test app, and `?action=<name>` for a named action.
  - `expectRedirect(response, { status?, location? })` asserts the redirect of a handled post (303 by default) and returns its `location`.
  - `expectFormErrors(response, { status?, errors?, values? })` asserts a rejected post (422 by default): the page rendered again with the messages and the echoed values, or the `INVALID_FORM` JSON with the messages by field.

### Patch Changes

- @tupik/core@1.8.0
  - @tupik/openapi@1.8.0

## 1.7.0

### Minor Changes

- ef9f4a2: Contract suites for adapter authors: `storageContract` and `ttlStoreContract`.
  
  - `storageContract({ create })` returns the cases a key/value storage with optional TTL must pass (`get`, `set`,
    `delete`, `clear` and, when present, `keys`), the interface of `Storage` in `@tupik/infra`.
  - `ttlStoreContract({ create })` returns the cases a store whose writes always carry a TTL must pass (`get`, `add`,
    `set`, `delete`), the interface `idempotency` and `webhookSignature` of `@tupik/middleware` take. It includes a
    case that calls `add` concurrently for one key and expects exactly one winner; `atomicAdd: false` leaves it out.
  - Each case is `{ name, run }`, to register with any test runner (`it(c.name, c.run)`), creates its own adapter
    through `create(now)` and rejects with a message naming the rule and what the adapter answered.
  - Expiry is checked on the clock handed to `create`, without waiting. For a backend with its own clock, `elapse`
    (a real sleep) and a short `ttlMs` do the same against the real thing.
  - The interfaces are described structurally (`StorageAdapter`, `TtlStoreAdapter`): the package gains no dependency.

### Patch Changes

- @tupik/core@1.7.0
  - @tupik/openapi@1.7.0

## 1.6.0

### Patch Changes

- @tupik/core@1.6.0
  - @tupik/openapi@1.6.0

## 1.5.7

### Patch Changes

- @tupik/core@1.5.7
  - @tupik/openapi@1.5.7

## 1.5.6

### Patch Changes

- Updated dependencies [60c22c6]
- Updated dependencies [60c22c6]
  - @tupik/openapi@1.5.6
  - @tupik/core@1.5.6

## 1.5.5

### Patch Changes

- Updated dependencies [d114484]
  - @tupik/core@1.5.5
  - @tupik/openapi@1.5.5

## 1.5.4

### Patch Changes

- 8f296cb: `tupik-fuzz` (and `tupik fuzz`) refuses an unknown option with exit 2, like the `@tupik/openapi` commands, instead of ignoring it: a misspelled `--principals` no longer runs the fuzzer anonymously and passes.
- Updated dependencies [6a0383f]
- Updated dependencies [8f296cb]
  - @tupik/core@1.5.4
  - @tupik/openapi@1.5.4

## 1.5.3

### Patch Changes

- @tupik/core@1.5.3
  - @tupik/openapi@1.5.3

## 1.5.2

### Patch Changes

- @tupik/core@1.5.2
  - @tupik/openapi@1.5.2

## 1.5.1

### Patch Changes

- @tupik/core@1.5.1
  - @tupik/openapi@1.5.1

## 1.5.0

### Patch Changes

- 26eb247: Fixes from the review of the auxiliary packages:
  
  - `@tupik/infra`: the redactor cleans what a value's `toJSON` returns (keys, IPs, depth and cycles), so an object cannot bypass redaction with its own `toJSON`. A `Date` in a log field or a trace attribute is now kept as its ISO string.
  - `@tupik/lint`: `tupik/no-unscoped-lookup` treats a handler as checked only when a comparison sets the record's owner or tenant against the principal. A comparison of the principal alone (a role check) no longer silences the rule. `--output` is resolved against the working directory.
  - `@tupik/mcp`: wildcard routes (`/files/*path`) become tools that take the rest of the path as `params.path`; `.` and `..` segments are refused. Two routes that would become the same tool name now fail when the server is created instead of one silently replacing the other.
  - `@tupik/testing`: the fuzzer reports classified fields that leak in error responses. `expectContract` sends placeholders for the captures of a route pattern (`test-id`) instead of the literal pattern. `inject` sends a `null` body as JSON `null`.
  - `@tupik/env`: `string({ pattern })` works with `g` and `y` regular expressions on every value. `url({ protocols })` matches protocol names in any case.
  - `@tupik/password`: a failed `initPassword` keeps the module that loaded before, instead of forcing a reload of the bundled file.
- 26eb247: Second review of the auxiliary packages.
  
  - `@tupik/lint`: `tupik/no-unscoped-lookup` counts a manual ownership check only when it is the test of an `if` whose branch returns or throws. A comparison whose result is discarded, one against a literal, or one whose branch does not leave the handler no longer silences the rule. `tupik/no-dynamic-key-write` follows request data by binding and function scope, and also tracks `Object.entries`/`Object.keys` callbacks, destructured handler parameters, `await ctx.req.json()`, and `Reflect.set`. Only `Object.create(null)` is exempt, and a key checked first (`ALLOWED.has(k)`, `Object.hasOwn`, a `__proto__` rejection that returns) is not reported.
  - `@tupik/env`: `boolean()` looks its words up in a `Map`, so `constructor` and `__proto__` are invalid values. `url({ protocols })` accepts names without the colon (`'https'`). Variables are read as own properties of the source, and a variable named `__proto__` is kept as an own value.
  - `@tupik/password`: concurrent `initPassword` calls load the wasm one after another, so a failing load no longer drops the module a concurrent good load is still loading.
  - `@tupik/mcp`: a `:param` value of `.` or `..` is refused like a wildcard dot segment, because the URL parser would normalize it out of the route.
  - `@tupik/infra`: a `toJSON` that returns a new object with another `toJSON` counts one level of depth per hop, so the redactor ends at `[truncated]` instead of overflowing the stack.
  - `@tupik/testing`: the fuzzer varies `*wildcard` captures too. `fillPath` encodes each part of a wildcard value. `expectContract` fills `:id` and `*rest` placeholders when the path has a query string.
  - `create-tupik`: the derived package name is capped at npm's 214 characters, and the Bun template pins `@types/bun` to `^1.4.5` instead of `latest`.
- Updated dependencies [26eb247]
- Updated dependencies [26eb247]
- Updated dependencies [26eb247]
- Updated dependencies [26eb247]
- Updated dependencies [26eb247]
- Updated dependencies [26eb247]
- Updated dependencies [26eb247]
  - @tupik/core@1.5.0
  - @tupik/openapi@1.5.0

## 1.4.1

### Patch Changes

- Updated dependencies [42bea6e]
  - @tupik/core@1.4.1
  - @tupik/openapi@1.4.1

## 1.4.0

### Patch Changes

- Updated dependencies [55211e9]
  - @tupik/core@1.4.0
  - @tupik/openapi@1.4.0

## 1.3.0

### Patch Changes

- Updated dependencies [83882d9]
  - @tupik/core@1.3.0
  - @tupik/openapi@1.3.0

## 1.2.1

### Patch Changes

- @tupik/core@1.2.1
- @tupik/openapi@1.2.1

## 1.2.0

### Patch Changes

- Updated dependencies
  - @tupik/core@1.2.0
  - @tupik/openapi@1.2.0

## 1.1.0

### Patch Changes

- @tupik/core@1.1.0
- @tupik/openapi@1.1.0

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
