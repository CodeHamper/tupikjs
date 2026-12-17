# @tupik/lint

Static analysis for **Tupik** handlers, built on the [Oxc](https://oxc.rs) parser (Rust, via `oxc-parser`).
It catches the API data leaks that type checking does not: lookups by id without an owner check (BOLA), database
rows returned as is, request data in logs and secrets written in the code. It also keeps three conventions of a
Tupik project: relative imports that name their file, no decorators and no environment reads inside handlers. CLI
for CI with text, JSON and SARIF (GitHub code scanning) output, plus a programmatic API.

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
```

Exit code: `0` clean or warnings only, `1` at least one `error`, `2` bad usage or invalid config.
`node_modules`, `dist`, `build`, `coverage` and `.d.ts` files are always skipped.

### GitHub code scanning

```yaml
- run: npx tupik-lint src --format sarif --output tupik-lint.sarif
  continue-on-error: true
- uses: github/codeql-action/upload-sarif@v3
  with:
    sarif_file: tupik-lint.sarif
```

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

## Rules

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

### `tupik/no-raw-row-response` (warn)

The handler returns (or passes to `ctx.json`) a query result as is: `SELECT *`, Drizzle `select()` /
`returning()` without columns, Prisma `findUnique` without `select`, `findById`. Every column goes to the client,
including the ones added later. Map the row, select the columns, or declare `schema.response` (Tupik's response
shaper strips unknown fields; routes with a schema, or a schema that is not an inline object, are skipped).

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

`runLintCli(argv)`, `formatText`/`formatJson`/`formatSarif`, `RULES` and `SECRET_PATTERNS` are exported too.

## Limits

The analysis is per file and syntactic. Handlers are found in `createModule(...).get|post|put|patch|delete|head|options('/path', { handler })`
and `.route(METHOD, '/path', { handler })`, with options inline or in a `const` of the same file. A lookup hidden in a
repository function in another file is not followed. Treat findings as review prompts; the BOLA guarantee comes from
`access: { owner }` at runtime.

## License

MIT
