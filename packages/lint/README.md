# @tupik/lint

Static security analysis for **Tupik** apps, built on the [Oxc](https://oxc.rs) parser (Rust, via `oxc-parser`).
It reads route handlers and the code around them and reports what type checking does not see: injection (SQL,
shell, HTML, dynamic code), requests, files and redirects steered by the client, lookups by id without an owner
check (BOLA), whole bodies written to the database, data that leaks through responses and logs, weak cookies, CORS
and cryptography, and secrets written in the code. It also keeps three conventions of a Tupik project: relative
imports that name their file, no decorators and no environment reads inside handlers. CLI for CI with text, JSON and
SARIF (GitHub code scanning) output, presets, inline suppression and a programmatic API.

Documentation: [tupik.org/docs/lint](https://tupik.org/docs/lint/)

## Install

```bash
npm install -D @tupik/lint
```

## CLI

```bash
npx tupik-lint src                       # directories, files or globs; default "."
npx tupik-lint 'src/**/*.ts' --format json
npx tupik-lint src --format sarif --output tupik-lint.sarif
npx tupik-lint src --preset security     # only the security rules
npx tupik-lint src --preset strict       # security rules as errors: any finding fails the build
```

Exit code: `0` clean or warnings only, `1` at least one `error`, `2` bad usage or invalid config.
`node_modules`, `dist`, `build`, `coverage` and `.d.ts` files are always skipped. `tupik-lint --help` lists every
rule with its default severity.

### GitHub code scanning

```yaml
- run: npx tupik-lint src --format sarif --output tupik-lint.sarif
  continue-on-error: true
- uses: github/codeql-action/upload-sarif@v3
  with:
    sarif_file: tupik-lint.sarif
```

Each SARIF rule carries its category and, for security rules, the weakness id as a tag (`external/cwe/cwe-089`),
so alerts can be filtered and grouped by class.

## Configuration

`tupik-lint.config.json` in the working directory (or `--config <file>`), else the `tupikLint` field of `package.json`:

```json
{
  "rules": {
    "tupik/no-unscoped-lookup": "error",
    "tupik/no-raw-row-response": "off"
  },
  "ignore": ["**/*.test.ts", "**/__tests__/**"]
}
```

Severities: `off`, `warn`, `error`. Test fixtures often hold fake tokens; ignore them if they are noise.

### Presets

`"preset"` in the config (or `--preset`, which wins) sets the starting severities; `rules` then overrides per rule.

| Preset | What runs |
| --- | --- |
| `recommended` (default) | Every rule at its default severity. |
| `security` | Only the security rules; the three convention rules are off. |
| `strict` | Security rules as `error`, conventions at their default: any security finding exits with `1`. |

```json
{ "preset": "strict", "rules": { "tupik/no-weak-crypto": "warn" } }
```

### Silencing one finding

A comment silences a finding where it is, so the reason stays next to the code. Text after ` -- ` is the reason.

```ts
// tupik-lint-disable-next-line tupik/no-weak-crypto -- ETag, not a signature
const etag = createHash('md5').update(body).digest('hex');

run(script); // tupik-lint-disable-line tupik/no-dynamic-code

/* tupik-lint-disable tupik/no-insecure-cookie */ // whole file, anywhere in it
```

Without rule ids the comment silences every rule on that line (or file). Name the rule: a bare comment also hides
the next finding somebody adds there.

An id must be a rule id with the `tupik/` prefix. Any other token (`no-weak-crypto`, `tupik/no-such-rule`) silences
nothing, and the comment is reported as `tupik/invalid-suppression` (error) in every output format, so the finding it
meant to hide still shows. Other valid ids in the same comment still apply.

## How request data is followed

Several rules ask the same question: does a value the client controls reach this call? The analysis follows, inside
one file, `ctx.body`, `ctx.query`, `ctx.params`, `ctx.headers`, `ctx.cookies`, `ctx.cookie(name)`, `ctx.req.url`,
`await ctx.req.json()` / `text()` / `formData()`, a handler's destructured `({ body, query, params })`, the same
names on `c`, `req`, `request` and `event`, and in browser code `location` and `document.referrer`. It goes through
local variables (per function, so the same name elsewhere is not confused), templates, `+`, `??`/`||`, ternaries,
string methods, `new URL(...)`, `JSON.stringify`, `decodeURIComponent` and path `join`/`resolve`.

A variable holds every value it is given: its initializer, then each assignment, `+=` included. Request data written
into it at any point reaches the uses of the variable (`let sql = 'SELECT ...'; sql += ctx.query.x; db.query(sql)`).
A string built from variables is read through them, so a constant bound to a `const` and concatenated with request
data is still reported, while a string made only of constants is not (`const dir = '/tmp'; exec('ls ' + dir)`).
A reassignment does not clear an earlier request value: `let q = ctx.query.q; q = 'x'` is still followed as request data.

It stops at:

- a number conversion (`Number(x)`, `parseInt(x)`), a predicate (`x.includes(...)`), `.length`;
- a lookup by key (`TABLE[ctx.params.name]`: the table is the allow-list);
- a replace that keeps an allow-list of characters (`x.replace(/[^a-z0-9-]/g, '')`);
- a call to a function of yours (`toSlug(x)`, `schema.parse(x)`): it may validate, and the analysis does not guess;
- the sanitizer of each rule (`escapeHtml` for HTML, `basename` for paths, `encodeURIComponent` for URLs).

A value also stops being reported when a check on it runs first: an `if` that calls something with the value and
leaves (`if (!ALLOWED.has(host)) return ...`, `if (!full.startsWith(base)) throw ...`), an assertion call
(`assertPublicUrl(url)`, names starting with `assert`, `validate`, `check`, `ensure`, `verify`), or a ternary/`if`
around the use (`isLocalPath(next) ? next : '/'`). A presence check (`if (!url) return`) is not validation.

## Rules

| Rule | Default | Class |
| --- | --- | --- |
| [`tupik/no-sql-injection`](#tupikno-sql-injection-error) | error | Injection |
| [`tupik/no-command-injection`](#tupikno-command-injection-error) | error | Injection |
| [`tupik/no-dynamic-code`](#tupikno-dynamic-code-error) | error | Injection |
| [`tupik/no-unescaped-html`](#tupikno-unescaped-html-error) | error | Injection (XSS) |
| [`tupik/no-ssrf`](#tupikno-ssrf-warn) | warn | Request steered by the client |
| [`tupik/no-path-traversal`](#tupikno-path-traversal-warn) | warn | Request steered by the client |
| [`tupik/no-open-redirect`](#tupikno-open-redirect-warn) | warn | Request steered by the client |
| [`tupik/no-unsafe-regex`](#tupikno-unsafe-regex-warn) | warn | Denial of service |
| [`tupik/no-unscoped-lookup`](#tupikno-unscoped-lookup-warn) | warn | Authorization |
| [`tupik/no-mass-assignment`](#tupikno-mass-assignment-warn) | warn | Authorization |
| [`tupik/no-dynamic-key-write`](#tupikno-dynamic-key-write-warn) | warn | Prototype pollution |
| [`tupik/no-raw-row-response`](#tupikno-raw-row-response-warn) | warn | Data exposure |
| [`tupik/no-leaky-response`](#tupikno-leaky-response-warn) | warn | Data exposure |
| [`tupik/no-log-request-data`](#tupikno-log-request-data-warn) | warn | Data exposure |
| [`tupik/no-hardcoded-secret`](#tupikno-hardcoded-secret-error) | error | Secrets |
| [`tupik/no-insecure-cookie`](#tupikno-insecure-cookie-warn) | warn | Browser policy |
| [`tupik/no-permissive-cors`](#tupikno-permissive-cors-warn) | warn | Browser policy |
| [`tupik/no-weak-crypto`](#tupikno-weak-crypto-warn) | warn | Cryptography |
| [`tupik/no-insecure-random`](#tupikno-insecure-random-warn) | warn | Cryptography |
| [`tupik/no-timing-unsafe-compare`](#tupikno-timing-unsafe-compare-warn) | warn | Cryptography |
| [`tupik/no-disabled-tls-verify`](#tupikno-disabled-tls-verify-error) | error | Cryptography |
| [`tupik/relative-import-extension`](#tupikrelative-import-extension-warn) | warn | Convention |
| [`tupik/no-decorators`](#tupikno-decorators-warn) | warn | Convention |
| [`tupik/no-process-env-in-handler`](#tupikno-process-env-in-handler-warn) | warn | Convention |

### `tupik/no-sql-injection` (error)

SQL text built with a template or `+` and passed to `query`, `execute`, `exec`, `prepare`, `raw`, `unsafe`, `run`,
`all`, `get`, `first` or the unsafe raw-query methods of an ORM, directly or through a `const` of the same function.
Request data in the text is always reported. Any other dynamic value is reported too, because a repository function
cannot know what its callers pass (`findByEmail(email)` is the usual shape of the bug).

Not reported: bound parameters (`prepare(sql).bind(v)`, `query(sql, [v])`), `sql` tagged templates (they
parameterize), literals and `const` literals of the file, `UPPER_CASE` constants, number conversions, placeholder
lists (`ids.map(() => '?').join(',')`), a value in an identifier position that does not come from the request
(`FROM ${table}`, `${table}.column`: a table name cannot be a parameter), and text that is not SQL.

```ts
// reported
db.prepare(`SELECT id FROM docs WHERE id = '${ctx.params.id}'`).first();
db.query(`SELECT id FROM docs ORDER BY ${ctx.query.sort}`);
// fixed
db.prepare('SELECT id FROM docs WHERE id = ?').bind(ctx.params.id).first();
if (!SORTABLE.has(sort)) return ctx.status(400).json({ error: 'sort' });
db.query(`SELECT id FROM docs ORDER BY ${sort}`);
```

### `tupik/no-command-injection` (error)

`exec` / `execSync` from `node:child_process` with anything but a literal string (the argument runs through a
shell), `spawn` / `spawnSync` / `execFile` / `execFileSync` with `shell: true` and a dynamic command or argument, and
a shell started with `-c` and a dynamic script (`spawn('sh', ['-c', script])`, also `Bun.spawn`). The rule follows
the import (named, default, namespace, `require`, `await import`), so a method called `exec` on a regular expression
or a database is not reported. Call the program with an argument array and no shell.

```ts
exec(`convert ${name} out.png`);              // reported
execFile('convert', [name, 'out.png']);       // fixed
```

### `tupik/no-dynamic-code` (error)

`eval(x)` (also `(0, eval)(x)` and `globalThis.eval`), `new Function(...)` / `Function(...)` with a dynamic body, a
string passed to `setTimeout` / `setInterval`, and `node:vm` scripts with a dynamic source (`runInNewContext`,
`runInThisContext`, `runInContext`, `compileFunction`, `new Script`). A literal source is not reported.

### `tupik/no-unescaped-html` (error)

Request data placed in HTML without escaping: `ctx.html(...)`, `new Response(body, { headers: { 'content-type':
'text/html' } })`, `dangerouslySetInnerHTML={{ __html }}`, `innerHTML` / `outerHTML`, `insertAdjacentHTML` and
`document.write`. A call whose name contains `escape`, `sanitize` or `purify` clears the value (`escapeHtml` from
`@tupik/pages`). JSX text (`<p>{value}</p>`) is escaped by the renderer and is not reported. `JSON.stringify` does
not make a value safe inside `<script>`: `</script>` in the data ends the block.

```ts
ctx.html(`<h1>Results for ${ctx.query.q}</h1>`);               // reported
ctx.html(`<h1>Results for ${escapeHtml(ctx.query.q)}</h1>`);   // fixed
```

### `tupik/no-ssrf` (warn)

`fetch`, `new Request`, the usual HTTP client functions and `http.get` / `https.request` called with a URL whose
**host** comes from the request: the whole value (`fetch(ctx.query.url)`), the part before the host ends
(`` `https://${host}/x` ``), or the first argument of `new URL(value, base)`, which may be absolute and replace the
base. A fixed origin with request data in the path or query is not reported
(`` `https://api.example/users/${ctx.params.id}` ``, `` `${config.apiUrl}/items/${id}` ``).

```ts
// reported
const res = await fetch(ctx.body.webhook);
// fixed
const target = new URL(ctx.body.webhook);
if (target.protocol !== 'https:' || !ALLOWED_HOSTS.has(target.hostname)) return ctx.status(400).json({ error: 'host' });
const res = await fetch(target, { redirect: 'error' });
```

### `tupik/no-path-traversal` (warn)

A file-system call (`node:fs`, `node:fs/promises`, `Bun.file`, `Bun.write`, `Deno.readFile`...) whose path is built
from request data: read, write, delete, list, stat, copy and rename. `join(base, name)` and `resolve(base, name)` do
not contain the path. Not reported with `basename(name)`, a prefix check after resolving, an allow-list of
characters, or a lookup by key. Functions with the same names from other modules are not reported.

```ts
// reported
readFile(join(UPLOADS, ctx.params.name));
// fixed
const full = resolve(UPLOADS, ctx.params.name);
if (!full.startsWith(UPLOADS + sep)) return ctx.status(400).json({ error: 'path' });
readFile(full);
```

### `tupik/no-open-redirect` (warn)

`ctx.redirect(...)`, `Response.redirect(...)`, a `location` header (`ctx.header('location', v)`,
`headers.set(...)`, `headers: { location: v }`) whose destination the client chooses. `'/' + next` is reported:
`next = '/host.example'` gives `//host.example`, another site. A path under a fixed prefix (`` `/docs/${slug}` ``),
a fixed origin and an encoded query value (`'/login?next=' + encodeURIComponent(next)`) are not reported.

```ts
// reported
return ctx.redirect(ctx.query.next ?? '/');
// fixed
const next = String(ctx.query.next ?? '/');
if (!next.startsWith('/') || next.startsWith('//') || next.includes('\\')) return ctx.redirect('/');
return ctx.redirect(next);
```

### `tupik/no-unsafe-regex` (warn)

Two shapes that let a request hold the event loop. A pattern built from request data (`new RegExp(ctx.query.q)`):
escape the value first (a call whose name contains `escape` clears it) or use `includes`. And a repetition inside
a repetition in any pattern, literal or string: `(a+)+`, `(\d*)*`, `([a-z]+)*`, `(?:\w+){2,}`. Groups with a
separator (`(\w+,)*`) and bounded counts (`{1,16}`) are not reported.

### `tupik/no-unscoped-lookup` (warn)

Inside a route handler, a database lookup that uses a route param (`ctx.params.id`, a destructured `id`, or a
local copy) without the principal, owner or tenant in the same filter. Any signed-in user can read or change
someone else's record by changing the id (BOLA, OWASP API1).

Recognized lookups: Drizzle `.where(...)` and relational `findFirst/findMany`, D1/SQLite `prepare(sql).bind(...)`
(the SQL counts as the filter), Prisma/TypeORM/Sequelize finders and mutations, `pg`/`mysql` `.query(...)`
and `sql\`...\`` templates.

Not reported when the route (or its module, via `access({ owner })` or `createModule(prefix, { access })`) declares
`access: { owner }`, when the filter mentions `owner`/`tenant`/`principal`/`userId`/`accountId`/`workspaceId`/`orgId`
(the param itself is ignored, so `/:userId` does not count), or when an `if` whose branch returns or throws compares
the record's owner with the principal (`if (row.ownerId !== ctx.principal.id) return ...`). A comparison whose result
is discarded, one against a literal, or one whose branch does not leave the handler does not count.

```ts
// reported
.get('/:id', { access: 'authenticated', handler: (ctx) => db.select().from(docs).where(eq(docs.id, ctx.params.id)) })
// fixed
.get('/:id', { access: { owner: (ctx) => ownerOf(ctx.params.id) }, handler: ... })
.get('/:id', { access: 'authenticated', handler: (ctx) =>
  db.select().from(docs).where(and(eq(docs.id, ctx.params.id), eq(docs.ownerId, ctx.principal.id))) })
```

### `tupik/no-mass-assignment` (warn)

In a route **without `schema.body`**, the whole request body written to the database: `values(ctx.body)`,
`set(ctx.body)`, `create({ data: body })`, `update(...)`, `insertOne(body)`, `{ $set: body }`, a spread
(`{ ...ctx.body, ownerId }`) or a local copy (`const input = ctx.body`, `await ctx.req.json()`). The client then
sets any column: `role`, `ownerId`, `verified`. Declare `schema.body` (the handler then sees only declared fields;
routes with a schema, or a schema that is not an inline object, are skipped) or copy the fields one by one.

### `tupik/no-raw-row-response` (warn)

The handler returns (or passes to `ctx.json`) a query result as is: `SELECT *`, Drizzle `select()` /
`returning()` without columns, Prisma `findUnique` without `select`, `findById`. Every column goes to the client,
including the ones added later. Map the row, select the columns, or declare `schema.response` (Tupik's response
shaper strips unknown fields; routes with a schema, or a schema that is not an inline object, are skipped).

### `tupik/no-leaky-response` (warn)

A response (`ctx.json`, `ctx.text`, `ctx.html`, `new Response`, or the object a handler returns) that carries a
stack trace (`err.stack`), the whole environment (`process.env`, `Bun.env`, `import.meta.env`, `ctx.runtime.env`,
also spread or stringified into a page) or an environment variable named like a secret (`env.JWT_SECRET`,
`process.env.DATABASE_URL`). A secret passed to a function (`sign(claims, env.JWT_SECRET)`,
`fetch(url, { headers })`) is being used, not sent, and is not reported; neither are names meant for the browser
(`PUBLIC_*`, `*_PUBLISHABLE_KEY`, `*_URL`).

### `tupik/no-log-request-data` (warn)

`console.*`, `logger.*`, `ctx.log.*` calls whose arguments include the request body or headers
(`ctx.body`, `ctx.headers`, `ctx.req.headers`, `request.headers`), the `authorization`/`cookie`/`x-api-key`
header values, or a value named like a credential (`token`, `password`, `cookie`, `secret`, `apiKey`, ...).
Log an allow-list of fields, or redact with `createLogger({ redact })` from `@tupik/infra`.

### `tupik/no-dynamic-key-write` (warn)

`obj[key] = value` where `key` comes from the request: `ctx.body`, `ctx.query`, `ctx.params`, `ctx.headers`,
`ctx.cookies`, `ctx.req.body`, a local copy of them, a destructured handler parameter (`({ body }) =>`,
`({ body: b }) =>`), `await ctx.req.json()` / `request.json()`, a `for...in` loop, or an `Object.keys` /
`Object.entries` callback (`Object.entries(ctx.body).forEach(([k, v]) => ...)`). Taint follows the binding and its
function, so the same name in another function is not reported. `Reflect.set(obj, key, value)` counts as a write,
and `Object.assign`, `merge`, `mergeWith`, `defaultsDeep`, `deepmerge`, `defu` or `extend` count with request data
as a source. A key named `__proto__`, `constructor` or `prototype` changes the prototype of the object (prototype
pollution). Only `Object.create(null)` is exempt (`Object.create({})` is not). A write is not reported when the key
is checked first: `if (!ALLOWED.has(k)) continue`, `if (Object.hasOwn(ALLOWED, k)) out[k] = v`, or
`if (k === '__proto__' || ...) return`. Use a `Map`, an `Object.create(null)` record, an allow-list of keys, or
copy with `{ ...data }`.

### `tupik/no-hardcoded-secret` (error)

A string literal in a known credential format, anywhere (`SECRET_PATTERNS`: Stripe `sk_live_`/`pk_live_`,
GitHub `ghp_`/`github_pat_`, AWS `AKIA`, Slack `xox?-`, Google `AIza`, OpenAI/Anthropic `sk-`, PEM private keys,
JWTs), or a random-looking value (≥ 16 characters, ≥ 3.5 bits of entropy per character, not a placeholder,
URL, path or `ENV_NAME`) assigned to a name like `secret`, `token`, `apiKey`, `password` or `privateKey`.

### `tupik/no-insecure-cookie` (warn)

`ctx.setCookie` and `serializeCookie` are secure by default (`Secure`, `HttpOnly`, `SameSite=Lax`). The rule reports
the defaults turned off with a literal: `secure: false`, `sameSite: false`, and `httpOnly: false` on a cookie named
like a login (`session`, `sid`, `token`, `auth`, `jwt`, `refresh`), also inside `cookie: { ... }` options of a
middleware. It also reports a `Set-Cookie` string written by hand without `HttpOnly`, `Secure` or `SameSite`.
`secure: config.production`, a CSRF cookie with `httpOnly: false`, a cookie being deleted (`Max-Age=0`) and
`sameSite: 'None'` with `secure: true` are not reported.

### `tupik/no-permissive-cors` (warn)

`cors({ ... })` options and CORS headers written by hand:

- `credentials: true` with every origin (`origin: '*'`, or no `origin`): `cors()` throws at startup, the lint says so before;
- `credentials: true` with a predicate that accepts everything (`origin: () => true`) or with `allowNullOrigin: true`;
- a loose origin test in the predicate: `origin.includes('example.com')`, `origin.startsWith('https://app.example.com')`
  (matches `https://app.example.com.attacker.example`), `origin.endsWith('example.com')` without the leading dot, or
  a pattern without both `^` and `$`;
- the request `Origin` copied into `access-control-allow-origin`, and `*` next to `access-control-allow-credentials: true`.

A list of origins, an exact comparison (`ALLOWED.has(origin)`) and `origin: '*'` without credentials are not reported.

### `tupik/no-weak-crypto` (warn)

`createHash('md5' | 'sha1' | ...)` and `crypto.subtle.digest('SHA-1', ...)`, `createHmac('md5', ...)`, ciphers with
known breaks or in ECB mode (`des`, `rc4`, `bf`, `aes-128-ecb`), `createCipher` (no IV), a **fixed IV or nonce**
(`createCipheriv(alg, key, Buffer.alloc(16))`, a literal, a `const` of bytes, `{ name: 'AES-GCM', iv: new
Uint8Array(12) }`), and the JWT algorithm `none`. HMAC-SHA1 is not reported (some protocols still require it), nor
is an algorithm chosen at runtime. MD5 as a cache key or ETag is harmless: silence that line with a reason.

### `tupik/no-insecure-random` (warn)

`Math.random()` in a value named like something an attacker must not guess: `token`, `secret`, `password`,
`nonce`, `salt`, `otp`, `csrf`, `sessionId`, `apiKey`, `resetCode`, `verificationCode`, as a variable, property,
assignment or the function that returns it (`generateToken`). Use `crypto.randomUUID()` or
`crypto.getRandomValues`. Delays, sampling, shuffles and list keys are not reported.

### `tupik/no-timing-unsafe-compare` (warn)

`===` / `!==` between a secret and another value: names ending in `signature`, `hmac`, `secret`, `apiKey`,
`password`, `passwordHash`, `csrf`, `otp` or a qualified `...Token`, and the `authorization`, `x-api-key` or
`*-signature` header read in place. Compare in constant time (`timingSafeEqual` from `node:crypto`,
`crypto.subtle.verify` for an HMAC, `webhookSignature` from `@tupik/middleware`). Comparisons with a literal,
`undefined` or `typeof`, a bare `token` against a non-secret (a word of a grammar), `tokenType`, lengths, and two
copies typed by the same person (`password !== confirmPassword`) are not reported.

### `tupik/no-disabled-tls-verify` (error)

`rejectUnauthorized: false` (agents, database drivers, `tls` options), `NODE_TLS_REJECT_UNAUTHORIZED = '0'` (assigned
or passed in an `env` object) and a `checkServerIdentity` that is empty or always passes. A value from
configuration (`rejectUnauthorized: config.verifyTls`) is not reported.

### `tupik/relative-import-extension` (warn)

A relative `import`, `export ... from`, side-effect `import './x'` or `import('./x')` whose specifier has no file
extension. Native ESM does not add one or look up an `index.js`, so the module is not found when the code runs
without a bundler (Node, Bun, a Worker built from plain modules). Type-only imports count too: TypeScript's
`nodenext` resolution asks for the same. In an app where a bundler resolves every import, turn the rule `off`. Bare specifiers (`@tupik/core`,
`node:fs`), specifiers with any extension (`./data.json`, `./icon.svg?raw`) and dynamic imports with a variable are not
reported. A folder (`'.'`, `'..'`, `'./utils/'`) is reported with its `index.js` as the fix.

```ts
// reported
import { user } from './user';
export * from './routes';
// fixed
import { user } from './user.js';
export * from './routes.js';
```

### `tupik/no-decorators` (warn)

A decorator (`@Something`) on a class, method, property, accessor or parameter, and an import of `reflect-metadata`
(`import`, `export ... from`, `require` or `import()`). Tupik declares routes, access and dependencies with fluent
builders and inferred types, and does not read decorator metadata, so a decorator has no effect on the framework.
Each decorator is one finding.

### `tupik/no-process-env-in-handler` (warn)

A read of `process.env` or `Bun.env` inside a route handler: `process.env.X`, `process.env['X']`, a destructuring of
`process.env` or a copy of the object. A handler runs on every request, the value is not validated or typed, and edge
runtimes have no `process.env` (variables arrive as the `env` argument of `fetch`). Validate once at startup with
`defineEnv(...).parse()` from `@tupik/env` and pass the value in as a dependency. Reads at module level or in startup
code are not reported, and `import.meta.env` is not checked.

## API

```ts
import { lintFiles, lintSource } from '@tupik/lint';

const diagnostics = lintSource(code, { filename: 'routes.ts', config: { rules: { 'tupik/no-raw-row-response': 'off' } } });
const { errorCount, warningCount } = await lintFiles(['src'], { cwd: process.cwd() });
```

`config` takes the same shape as the file: `{ preset, rules, ignore }`. `runLintCli(argv)`,
`formatText`/`formatJson`/`formatSarif`, `RULES` (each with `id`, `category`, `cwe`, `defaultSeverity` and
`description`), `PRESETS` and `SECRET_PATTERNS` are exported too.

## Limits

The analysis is per file and syntactic. Handlers are found in `createModule(...).get|post|put|patch|delete|head|options('/path', { handler })`
and `.route(METHOD, '/path', { handler })`, with options inline or in a `const` of the same file. A lookup hidden in a
repository function in another file is not followed, and neither is request data passed to a function in another
file: there the rules that do not need the origin of a value still apply (interpolated SQL, `exec` with a dynamic
string, `eval`). Types are not read, so a param validated as a number by `schema.params` still counts as request
data; convert it (`Number(id)`) or silence the line. Treat findings as review prompts; the BOLA guarantee comes from
`access: { owner }` at runtime, and input validation from the route `schema`.

## License

MIT
