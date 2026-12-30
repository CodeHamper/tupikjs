# Contributing to Tupik

Thanks for helping. Tupik's promise is that an API built with it does not leak data by omission, so every
change is judged first by whether it keeps that promise, then by everything else.

Security issues do not go here: follow [SECURITY.md](SECURITY.md).

## Setup

- Node.js **22.12 or later** for the repository, the packages and the site (the root `engines` says so). CI runs
  22 and 24; do not use APIs that exist only in 24.
- pnpm **10.34.9** (pinned in `packageManager`; `corepack enable` picks it up).

```bash
git clone https://github.com/CodeHamper/tupikjs.git
cd tupikjs
pnpm install
pnpm build
```

## Validation

Run before opening a pull request; CI runs the same commands.

| Command | Checks |
| --- | --- |
| `pnpm typecheck` | every package and app |
| `pnpm build` | every package (ESM + types via `unbuild`) and the site |
| `pnpm test` | Vitest, one project per package |
| `pnpm test:skill` | every `ts compile` example of the Agent Skill and of this README compiles |
| `pnpm contract:check` | the reference contract did not break |
| `pnpm bench:ci` | the router did not regress |
| `pnpm bench:startup` | importing `@tupik/core` and a minimal cold start stay within `startup` of `benchmarks/budgets.json` (needs `@tupik/core` built) |
| `pnpm llms:check` | `llms.txt` and `llms-full.txt` match their sources |
| `pnpm test:llms` | the generator of `llms.txt` and `llms-full.txt` |
| `pnpm test:workflows` | every GitHub Action is pinned by commit, tokens are read-only by default, and the CodeQL gate is in place |
| `pnpm test:sarif` | the severity gate of the CodeQL workflow |
| `node scripts/typecheck-native.mjs <tsc>` | the packages compile the same with TypeScript 7 (the header of the script says how to install it) |

Not run by CI:

| Command | Checks |
| --- | --- |
| `pnpm --filter @tupik/core test:mutation` | the router tests notice a changed router (mutation score, floor 90%; about 5 minutes, installs the tool in `packages/core/.mutation`) |

Filter to one package while working: `pnpm --filter @tupik/core test`.

Runtime smoke tests (outside CI, run them when you touch a driver):

| Command | Checks |
| --- | --- |
| `bun run packages/bun/scripts/smoke.ts` | `serveBun` on a real `Bun.serve` |
| `pnpm --filter @tupik/edge smoke:deno` | `Deno.serve(toEdgeHandler(app))` on Deno 2.9.6 from the official `deno` npm package (build `@tupik/core` and `@tupik/edge` first) |

## Code scanning

`.github/workflows/codeql.yml` runs CodeQL (`javascript-typescript`, default queries, no build) on pull requests to `main`,
on pushes to `main` and every Monday. It always analyzes the whole repository, not only the lines of the pull request.

The one exception is `benchmarks/**/fixtures/**`, excluded in `.github/codeql/codeql-config.yml`: small benchmark sites,
never published or deployed, that render the Markdown stored beside them as raw HTML. Do not add a path there to silence a
finding in code that ships or runs elsewhere.

`scripts/check-sarif.mjs` then fails the job on any finding of level `error`. `warning` and `note` do not fail it. All
of them are uploaded to the Security tab, also when the gate fails. A pull request from a fork has a read-only token, so
its findings are not uploaded: the gate still runs, and lists the errors in the job log.

The level is the SARIF one, not the "High" or "Critical" security severity GitHub shows next to an alert. Dismissing an
alert in the Security tab does not change the SARIF file, so it does not turn the gate green: fix the code.

A pull request shows two checks with almost the same name:

- `codeql` is the job of the workflow. It fails when `scripts/check-sarif.mjs` finds a SARIF `error` in the repository, or
  when the analysis itself fails.
- `CodeQL` is created by GitHub code scanning after the upload. It looks at the new alerts in the code the pull request
  changes and, by default, fails on severity `error` and on security severity `high` or `critical`.

They can disagree. Most of the warnings CodeQL reports here have security severity `high`, so a new one can leave `codeql`
green and `CodeQL` red. Read the alert and fix it, or explain in the pull request why it does not apply. `codeql` is the one
meant to become a required check ([docs/RELEASING.md](docs/RELEASING.md#branch-protection-on-main-maintainer)).

To check a SARIF file by hand (CodeQL itself runs only in CI):

```bash
node scripts/check-sarif.mjs results.sarif                      # fails on error
node scripts/check-sarif.mjs results.sarif --min-level warning  # fails on warning and error
```

It takes one or more files; folders are not searched. Exit code 0 is no finding at that level, 1 is findings, 2 is bad
usage or a file that is not a finished, successful SARIF 2.1.0 analysis; it then prints no summary.

## Test first

Write the failing test, watch it fail, write the smallest code that passes, then refactor. Bug fixes start with
a test that reproduces the bug. Security fixes also get a test with the hostile input. Test names describe
behaviour (`'answers 404 to a principal that does not own the record'`).

## Changesets

Every change to a published package needs a changeset:

```bash
pnpm changeset
```

The 17 core packages share one version, and the 5 CSS `@tupik/ui*` packages share another (`.changeset/config.json#fixed`).
`@tupik/pages`, `@tupik/ui-native`, `@tupik/ui-react`, `@tupik/postgres`, `@tupik/redis`, `@tupik/mobile` and `@tupik/mobile-updates` have versions of their own.
The core follows semver since 1.0.0: a `major` is any
change that can break a consumer, type-level breaks included; a `minor` adds without breaking; a `patch` changes
nothing a correct program can observe. The full
policy is in [docs/RELEASING.md](docs/RELEASING.md). Never publish, tag or push a release yourself.

## Rules that are not negotiable

1. `@tupik/core` keeps **zero runtime dependencies** and never imports `node:*`.
2. No decorators, no `reflect-metadata`: fluent builders, plain functions and type inference.
3. TypeScript `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes` and `noImplicitOverride` stay on.
   No `any`; `as unknown as T` only with a comment that justifies it.
4. Native ESM, relative imports with the `.js` suffix, build configuration only in each package's `build.config.ts`.
5. **Secure by default.** A new option never weakens an existing default silently. Turning a protection off is
   explicit, named for what it does, and documented.
6. **Errors that teach.** A configuration error names the route or option and says how to fix it, so a person or an
   AI assistant can correct it without reading the source.
7. One source per piece of content: generated files (`llms.txt`, the skill copy in `create-tupik`) are rebuilt, not
   edited by hand.

## Proposing a new middleware

Open an issue first with:

- the problem and who needs it (a real API that does this by hand is the best argument);
- the threat model: what an attacker controls, and how the middleware fails (it must fail closed);
- the options, with the safe value as the default.

Then the pull request:

- Web Standards only (WebCrypto, `fetch`, streams): it must run on Node, Bun and Cloudflare Workers. Cloudflare
  bindings are duck-typed; no `cloudflare:workers` import.
- One module in `packages/middleware/src/`, exported with its `<Name>Options` type from the package index.
- Errors as RFC 9457 problems with a `code` member.
- Never logs or stores request bodies, credentials or classified fields.
- Tests for the happy path, the misconfiguration errors and hostile input.
- A row in the middleware README, a line in the skill's `references/middleware.md` with its safe use, and a changeset.

## Pull requests

- Small and focused; one concern per pull request.
- Conventional commit messages (`feat:`, `fix:`, `docs:`, `chore:`, `perf:`, `test:`).
- Code, comments and documentation in English.
- Say in the description which validation commands you ran (the pull request template has the checklist).
- Bugs and feature requests use the issue forms; vulnerabilities go to
  [GitHub Security Advisories](https://github.com/CodeHamper/tupikjs/security/advisories/new), never to a public issue.
- Releases are cut by the maintainer by merging the "Version Packages" pull request; see
  [docs/RELEASING.md](docs/RELEASING.md).
