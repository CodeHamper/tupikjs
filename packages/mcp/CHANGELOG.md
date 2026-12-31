# @tupik/mcp

## 1.25.5

### Patch Changes

- @tupik/core@1.25.5
  - @tupik/openapi@1.25.5

## 1.25.4

### Patch Changes

- @tupik/core@1.25.4
  - @tupik/openapi@1.25.4

## 1.25.3

### Patch Changes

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

### Minor Changes

- c9a9ee5: Add the `toolsPageSize` option to `createMcpServer`: `tools/list` returns at most that many tools per page and an
  opaque `nextCursor` while tools remain, which the client sends back as `params.cursor`; a cursor the server did not hand
  out is an `invalidParams` (`-32602`) error. Both request styles (with `initialize` and version 2026-07-28) page the same
  way. A non-positive or non-integer value throws `RangeError`. Without the option every tool is returned in one result,
  as before.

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

### Patch Changes

- @tupik/core@1.17.0
  - @tupik/openapi@1.17.0

## 1.16.0

### Patch Changes

- Updated dependencies [5d43ef6]
  - @tupik/core@1.16.0
  - @tupik/openapi@1.16.0

## 1.15.0

### Minor Changes

- d1e30cf: `createMcpServer` speaks the MCP version `2026-07-28`, which has no handshake, and still serves older clients on the same
  endpoint. Each request chooses, and nothing needs to be configured.
  
  - New method `server/discover`. Results of this version carry `resultType`, the server info in `_meta` and, on lists, a
    caching hint. The new `cache` option changes the hint (default 5 minutes, `private`).
  - The `MCP-Protocol-Version`, `Mcp-Method` and `Mcp-Name` headers are compared with the body, and so are the
    `Mcp-Param-*` headers of arguments with `x-mcp-header` in their JSON Schema. A difference gets 400 with `-32020`.
  - `traceparent` and `tracestate` in `_meta` reach the route as headers.
  - `initialize` also accepts `2025-11-25`. New export `MCP_STATELESS_VERSIONS`; `JsonRpcError` has an optional `data`.
  
  For older clients one answer changed: an unknown `MCP-Protocol-Version` header still gets 400, now with the code `-32022`,
  the request id and the supported version, instead of `-32600`.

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

### Patch Changes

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

### Patch Changes

- @tupik/core@1.8.0
  - @tupik/openapi@1.8.0

## 1.7.0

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

- d114484: `@tupik/core`: `new HttpError` rejects a status that is not an integer from 200 to 599 (or is 204, 205 or 304) with a `RangeError`, and `readLimitedBytes` is now exported as public API (reads a body stream up to a byte limit, throwing `HttpError` 413 above it). `@tupik/mcp` reads its request body with the core helper instead of a private copy.
- Updated dependencies [d114484]
  - @tupik/core@1.5.5
  - @tupik/openapi@1.5.5

## 1.5.4

### Patch Changes

- 8f296cb: A tool call now joins its path to the request origin instead of resolving it as a relative URL. A root wildcard value such as `/evil.example/admin/drop` used to become a protocol-relative URL whose path reached a route that was never opted in; it now stays inside the tool's own route.
  
  Path params must be non-empty: an empty `:param` collapsed the path into `//` and could reach another route, and now answers `-32602`.
  
  The JSON-RPC request body is capped by the new `maxBodyBytes` option (default 1 MiB, the same as `@tupik/core` route bodies). A larger declared or streamed body answers 413 without being read in full.
  
  A `body` argument on a method that cannot carry one (`GET`, `DELETE`...) answers `-32602` instead of an internal error.
  
  A reply whose status the route contract does not declare is redacted with the `pii`, `health` and `secret` fields of every declared status, so an unexpected status no longer hands classified fields to the model.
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
