# @tupik/lint

## 1.25.5

No changes in this release.

## 1.25.4

No changes in this release.

## 1.25.3

### Patch Changes

- ccbc298: Trim leading and trailing slashes with linear index scans instead of regular expressions. Inputs with long runs of slashes (a lint directory pattern, an update server URL, the `tupik` CLI working directory, `llms.base`, image `variants`, the `cloudflareImages` origin and source, and the test app `baseUrl`) are now trimmed in linear time. Security hardening flagged by static analysis; no behavior change.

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

No changes in this release.

## 1.15.0

No changes in this release.

## 1.14.0

### Minor Changes

- 9558b88: `tupik/no-raw-row-response` also warns about a database row in a hand-built response: `Response.json(row)`,
  `new Response(JSON.stringify(row))`, `ctx.text(JSON.stringify(row))` and `ctx.html(JSON.stringify(row))`. These are
  reported with a response schema too, because response shaping does not run on them. `(ctx) => ctx.json(<query>)`
  without a block body is now reported like the block form.

## 1.13.0

### Patch Changes

- ac324a1: READMEs checked against the code. The usage examples of `@tupik/core`, `@tupik/middleware`, `@tupik/node`, `@tupik/uws`
  and `@tupik/testing` compile in strict mode. New in the text: every `createApp` option, the timeouts and retries of
  `@tupik/client`, `create-tupik --example`, and how npm, pnpm and bun pass flags to `create-tupik`. The rule links that
  `tupik-lint` writes in SARIF (`helpUri`) now reach the section of the rule. No code changed.

## 1.12.1

No changes in this release.

## 1.12.0

No changes in this release.

## 1.11.0

### Patch Changes

- ffc0d09: `tupik/no-sql-injection` and `tupik/no-command-injection` follow request data through variables. A `const`/`let` is read through every value it receives, so `sql += ctx.query.x` and `query(sql + x)` with a `const sql` are reported, and so is `cmd = ctx.query.dir` followed by `exec(cmd)`. A variable that only ever holds constant text is still not reported (`let cmd = 'ls'; cmd = 'ls -la'; exec(cmd)`). The initializer of a reassigned variable is no longer treated as its only value, in any rule.
- ffc0d09: A suppression comment whose id is not a rule id with the `tupik/` prefix no longer silences every rule. Such an id (`tupik-lint-disable no-dynamic-code`, `tupik/no-such-rule`) silences nothing and is reported as `tupik/invalid-suppression`, an error, in the text, JSON and SARIF outputs. A bare `tupik-lint-disable` with no ids still silences every rule on its line or in its file.

## 1.10.0

No changes in this release.

## 1.9.0

### Minor Changes

- 88e8c0f: `@tupik/lint` grows from a handful of data-leak checks into a security analysis of a Tupik app: 16 new rules, a
  request-data flow analysis that they share, presets and inline suppression. The fixed group bumps together.
  
  New rules (ids `tupik/...`):
  
  - Injection: `no-sql-injection` (SQL text built with a template or `+` instead of bound parameters),
    `no-command-injection` (`exec` with a dynamic string, `spawn` with `shell: true`, `sh -c`), `no-dynamic-code`
    (`eval`, `new Function`, `node:vm`, a string passed to a timer) and `no-unescaped-html` (request data in
    `ctx.html`, a `text/html` response, `dangerouslySetInnerHTML` or `innerHTML`). These four are `error` by default.
  - Requests steered by the client: `no-ssrf` (the host of a `fetch` comes from the request), `no-path-traversal`
    (a file-system path built from request data) and `no-open-redirect` (`ctx.redirect` or a `location` header).
  - Denial of service: `no-unsafe-regex` (a pattern built from request data, or a repetition inside a repetition).
  - Authorization and exposure: `no-mass-assignment` (the whole body written to the database in a route without
    `schema.body`) and `no-leaky-response` (a stack trace, the whole environment or a secret variable in a response).
  - Browser policy: `no-insecure-cookie` (the secure defaults of `ctx.setCookie` turned off, or a `Set-Cookie` string
    without `HttpOnly`, `Secure` or `SameSite`) and `no-permissive-cors` (credentials with every origin, loose origin
    tests, the `Origin` header copied back).
  - Cryptography: `no-weak-crypto` (MD5, SHA-1, DES, RC4, ECB, a fixed IV, the JWT `none` algorithm),
    `no-insecure-random` (`Math.random()` for a token or secret), `no-timing-unsafe-compare` (a signature, key or token
    compared with `===`) and `no-disabled-tls-verify` (`rejectUnauthorized: false`, `error` by default).
  
  The rules that depend on where a value comes from follow `ctx.body`, `ctx.query`, `ctx.params`, headers, cookies,
  `ctx.req.url` and `await ctx.req.json()` through local variables, templates and string methods inside one file. A
  number conversion, a lookup by key, the sanitizer of the rule (`escapeHtml`, `basename`, `encodeURIComponent`) or a
  check that runs first (`if (!ALLOWED.has(host)) return`) clears the value.
  
  Also new, all additive:
  
  - `--preset recommended | security | strict` and `"preset"` in the config. `security` runs only the security rules;
    `strict` runs them as `error`. Without a preset nothing changes for the existing rules.
  - Suppression comments: `// tupik-lint-disable-next-line tupik/<rule> -- reason`, `tupik-lint-disable-line` and
    `tupik-lint-disable` for a file.
  - Every rule has a `category` (`security` or `convention`) and security rules a `cwe`; SARIF output tags each rule
    with both, and `--help` lists the rules by category.
  - `PRESETS` and the `Preset` and `RuleCategory` types are exported; `RouteInfo` gains `bodySchema`.
  
  A project that already runs `tupik-lint` will see findings from the new rules. Four of them are errors by default,
  so a build that passed may now exit with `1`: fix the finding, silence it with a comment and a reason, or set the
  rule to `warn` in the config.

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
