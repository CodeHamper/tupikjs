---
"@tupik/lint": minor
---

`@tupik/lint` grows from a handful of data-leak checks into a security analysis of a Tupik app: 16 new rules, a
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
