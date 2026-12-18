# @tupik/lint

## 1.8.0

### Minor Changes

- 784f4c2: Three rules that keep conventions of a Tupik project, all `warn` by default:
  
  - `tupik/relative-import-extension`: a relative `import`, `export ... from` or `import()` without a file extension, or pointing at a folder. Native ESM adds no extension and looks up no index file, so the specifier must name the file (`./user.js`).
  - `tupik/no-decorators`: a decorator, or an import of `reflect-metadata`. Routes, access and dependencies are declared with fluent builders and inferred types.
  - `tupik/no-process-env-in-handler`: `process.env` or `Bun.env` read inside a route handler. Validate the environment once at startup (`@tupik/env`) and pass the value in.
  
  Set a rule to `"off"` in the config to disable it. The `--help` rule list is aligned to the longest rule id.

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

No changes in this release.

## 1.5.3

No changes in this release.

## 1.5.2

No changes in this release.

## 1.5.1

No changes in this release.

## 1.5.0

### Minor Changes

- 26eb247: `parseCookies` returns a record without a prototype: `cookies.constructor` and other inherited names are `undefined`, and `__proto__` is an ordinary cookie name.
  
  New `@tupik/lint` rule `tupik/no-dynamic-key-write` (warn): flags `obj[key] = value` with a key taken from the request (body, query, params, headers, cookies, their copies and loops over them) and `Object.assign` or deep merge helpers with request data as a source, which allow prototype pollution through `__proto__`.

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

### Patch Changes

- `tupik/no-hardcoded-secret` no longer flags a CSS custom property (`--color-primary`) stored under a name that contains "token", such as a design token.
