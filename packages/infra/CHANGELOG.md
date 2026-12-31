# @tupik/infra

## 1.25.5

No changes in this release.

## 1.25.4

No changes in this release.

## 1.25.3

No changes in this release.

## 1.25.2

No changes in this release.

## 1.25.1

No changes in this release.

## 1.25.0

No changes in this release.

## 1.24.12

No changes in this release.

## 1.24.11

No changes in this release.

## 1.24.10

No changes in this release.

## 1.24.9

No changes in this release.

## 1.24.8

No changes in this release.

## 1.24.7

No changes in this release.

## 1.24.6

No changes in this release.

## 1.24.5

No changes in this release.

## 1.24.4

No changes in this release.

## 1.24.3

No changes in this release.

## 1.24.2

No changes in this release.

## 1.24.1

No changes in this release.

## 1.24.0

No changes in this release.

## 1.23.1

No changes in this release.

## 1.23.0

No changes in this release.

## 1.22.3

No changes in this release.

## 1.22.2

No changes in this release.

## 1.22.1

No changes in this release.

## 1.22.0

No changes in this release.

## 1.21.0

No changes in this release.

## 1.20.0

No changes in this release.

## 1.19.0

No changes in this release.

## 1.18.1

No changes in this release.

## 1.18.0

No changes in this release.

## 1.17.0

No changes in this release.

## 1.16.0

### Patch Changes

- a628dc5: The documentation of `Storage` says what exists: the package has the in-memory implementation only, and the middlewares
  of `@tupik/middleware` do not use this interface.

## 1.15.0

No changes in this release.

## 1.14.0

No changes in this release.

## 1.13.0

No changes in this release.

## 1.12.1

No changes in this release.

## 1.12.0

No changes in this release.

## 1.11.0

### Patch Changes

- ffc0d09: The logger redacts keys that have `pwd`, `pin`, `cvv` or `otp` as a whole word (`userPin`, `otp_code`, `cardCvv`); keys that only contain those letters (`shipping`, `pinned`, `spinner`, `opinion`) are kept. The password of a `scheme://user:password@host` URL is replaced by `[redacted]` in every string the logger writes, including messages, error messages and stacks. The `createRedactor` function used by `@tupik/middleware` gets the same rules when that package is rebuilt.

## 1.10.0

No changes in this release.

## 1.9.0

No changes in this release.

## 1.8.0

No changes in this release.

## 1.7.0

No changes in this release.

## 1.6.0

No changes in this release.

## 1.5.7

No changes in this release.

## 1.5.6

No changes in this release.

## 1.5.5

No changes in this release.

## 1.5.4

### Patch Changes

- 8f296cb: Redaction now matches keys ignoring case, `-` and `_`, and by the last segment of a dotted key, so `accessToken`, `API_KEY`, `headers.authorization` or the OpenTelemetry attribute `http.request.header.x-forwarded-for` no longer slip past `DEFAULT_REDACT_KEYS` and `IP_LOG_KEYS`. Extra `redact` keys are matched the same way. `DEFAULT_REDACT_KEYS` also lists `x-access-token`, `passwd`, `access_token`, `refresh_token`, `id_token`, `client_secret`, `api_key` and `private_key`, and `IP_LOG_KEYS` lists `true-client-ip` and `x-client-ip`. Any key containing `authorization`, `token`, `secret`, `signature`, `passw`, `session`, `apikey`, `cookie`, `csrf` or `xsrf` is now redacted as well (for example `sessionId`, `webhookSignature`, `githubTokenRaw`); bare `auth` is not used, so `author` and `authenticated` stay readable. Logs and span attributes may show more `[redacted]` values than before.
  
  A value under an IP key that is not a string is no longer written raw: arrays are masked per item and any other value becomes `[redacted]`.
  
  A `__proto__` key in logged data (for example from `JSON.parse`) stays an own, redacted field instead of becoming the prototype of the copy.
  
  `createMemoryStorage` now sweeps expired entries during writes (amortized O(1)), so keys written with a TTL and never read again no longer grow the map without bound.

## 1.5.3

No changes in this release.

## 1.5.2

No changes in this release.

## 1.5.1

No changes in this release.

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

## 1.4.1

No changes in this release.

## 1.4.0

## 1.3.0

## 1.2.1

## 1.2.0

## 1.1.0

## 1.0.0

### Major Changes

- First stable release, published on npm together with every `@tupik/*` package and `create-tupik`. The changes since 0.2.1 are summarized in the [root changelog](https://github.com/CodeHamper/tupikjs/blob/main/CHANGELOG.md#100-2026-12-02).

## 0.2.1

## 0.2.0

### Minor Changes

- b947109: `@tupik/infra` is now a real, public package: `createMemoryStorage` + `namespaced` (pluggable key/value storage with TTL), `createLogger` (structured JSON logger with level filtering, child bindings and redaction) and `createRuntimeTracer` (duck-typed OpenTelemetry spans, no SDK dependency). Zero dependencies, no `node:*` imports. `create-tupik` is no longer private, so `pnpm create tupik` can be installed once published.

### Patch Changes

- 29c40e1: Every package now ships a README, its own MIT `LICENSE` file and npm metadata (`description`, `keywords`, `homepage`, `repository` with `directory`, `bugs`). `create-tupik` no longer declares an `exports` entry: it is a CLI-only package (`bin`), and importing it used to execute the CLI.
