# create-tupik

## 1.5.6

### Patch Changes

- 60c22c6: `tupik routes` lists every route with its access rule, auth level, sensitive data and tags, and `tupik request` calls the app in process (no server, no port) and prints `{ status, headers, body }` as JSON. New projects get `npm run routes` and `npm run request`, and their AGENTS.md tells agents to use them. A module written `src/app.ts` (as the generated scripts do) now loads as a file instead of failing as a package name.
- 639f54a: The Pages starters now live as real files under `packages/create-tupik/starters/pages`; the generated output is unchanged.

## 1.5.5

No changes in this release.

## 1.5.4

No changes in this release.

## 1.5.3

### Patch Changes

- 510050f: The workers template installs `@cloudflare/workers-types@^5.0.0`, the major that `wrangler@4` expects, so `npm install` resolves in a fresh project.
  
  The pages starter wraps its narrow sections in `container container-narrow`: `container-narrow` only sets the width, so the blog list, the docs index and the landing closing section were touching the left edge.

## 1.5.2

### Patch Changes

- 2287846: The pages starter installs `@tupik/pages@^0.2.0` and `@tupik/ui@^0.1.1`, so new projects get layout heads, affixed route params and the tokens export.

## 1.5.1

### Patch Changes

- 7a080d5: The Pages starter no longer prints the preview notice: `@tupik/pages` and the Tupik UI packages are on npm, so `npm install` works right after scaffolding.

## 1.5.0

### Minor Changes

- 26eb247: `create-tupik --example <minimal|webhooks|realtime|mcp-server>` scaffolds a complete example app (Task 9). The flag is orthogonal to `--template`, implies the Node.js runtime (the only runtime of this round), and the generated project carries its tests (`@tupik/testing`), a manager-agnostic `check` script that includes the `tupik contract check` against the shipped `contract/baseline.json`, and published `@tupik/*` ranges (never `workspace:^`). The runtime templates (`node`/`bun`/`workers`) likewise gain `contract/baseline.json`, a `contract` script and a `check` script.
- 26eb247: `create-tupik --template pages --theme <landing|blog|docs>` scaffolds a Tupik Pages site (Preact SSR and islands) styled with Tupik UI: a landing page with pricing, a blog with posts or a docs site with a sidebar. Each theme has one data page whose loader returns a `secret` field the props schema cuts, and one island. `--theme` alone implies `--template pages`. `@tupik/pages`, `@tupik/ui` and `@tupik/ui-blocks` are still previews, so the generated project prints a notice until they are on npm.

### Patch Changes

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

### Patch Changes

- 96f718f: New projects link to the documentation at https://tupik.org (README and `AGENTS.md`).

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
