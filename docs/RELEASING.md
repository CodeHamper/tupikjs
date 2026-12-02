# Releasing Tupik

This document is the release policy for the publishable packages of this monorepo. **Publishing to npm,
pushing tags and pushing release commits are separate actions that each require explicit authorization
from the maintainer.** Nothing in this document or in CI publishes on its own initiative outside the
`release.yml` workflow, and that workflow only runs on `main` of the real GitHub repository.

## Packages

Published (all `license: MIT`, `publishConfig.access: public`, `files: ["dist"]`, plus `bin` where a CLI exists):

| Package | Notes |
| --- | --- |
| `@tupik/core` | `dependencies: {}`: must stay zero-dependency and free of `node:*` imports |
| `@tupik/schema`, `@tupik/node`, `@tupik/edge`, `@tupik/bun`, `@tupik/client`, `@tupik/middleware`, `@tupik/testing` | depend on `@tupik/core` via `workspace:^` |
| `@tupik/openapi` | ships the `tupik-contract` bin (`bin/contract-cli.mjs`) and the `./cli` export |
| `@tupik/infra` | zero dependencies, no `node:*` |
| `@tupik/env`, `@tupik/hono`, `@tupik/mcp` | `@tupik/hono` has `hono` as a peer dependency |
| `@tupik/lint` | ships the `tupik-lint` bin; depends on `oxc-parser` |
| `@tupik/password` | ships the Argon2id `.wasm` and the `./workers` entry |
| `create-tupik` | CLI only (`bin`), no `exports` |

Never published: `@tupik/docs` (site) and `benchmarks` (both `private` and in `.changeset/config.json#ignore`).

## Versioning: lockstep (`fixed`)

All published packages share one version (`.changeset/config.json#fixed`). Reason: `create-tupik`
scaffolds projects with a single caret range (`^1.0.0`) for `@tupik/core`, the runtime adapter,
`@tupik/openapi` and `@tupik/testing`. Mixed versions would make freshly scaffolded projects resolve
versions that do not match each other.

`create-tupik`'s `VERSION` (`src/cli.ts`) and `TUPIK_RANGE` (`src/templates.ts`) must equal the released
version; both are asserted by the `create-tupik` test suite, so `pnpm test` fails after
`pnpm changeset version` until they are updated in the same release commit.

## Semver policy (1.x)

Tupik is stable since `1.0.0` (2026-12-02). Caret ranges (`^1.0.0`) accept every `1.x` release, so a minor or a
patch must never break a consumer:

| Bump | Meaning | Examples |
| --- | --- | --- |
| **patch** `1.y.Z` | No observable change to the public runtime API **or** to the public types of a correct program. Bug and security fixes, perf, docs, packaging metadata. | faster router, README, fixing a wrong 500 |
| **minor** `1.Y.0` | Backwards compatible additions: new exports, options, middlewares or packages. | new middleware, new option with a safe default |
| **major** `X.0.0` | Any break, at runtime **or** in the types. | a type change that makes previously compiling code fail (e.g. TS2684 from explicit type arguments on module verbs read through `this`) |

Rules:

1. **Type-level breaks count as breaking.** A change that turns a compiling consumer program into a
   compile error (like TS2684 above) is a major, even when runtime behaviour is
   identical. The changeset must show the failing form and the workaround.
2. **Every change under `packages/**` needs a changeset** (`pnpm changeset`). CI enforces this on pull
   requests (`changeset` job in `.github/workflows/ci.yml`). Changes outside `packages/` (site,
   benchmarks, CI, docs) do not. Changes under `packages/` with no release impact (tests only) use
   an empty changeset: `pnpm changeset --empty`.
3. Architecture rules are part of the contract and are never relaxed by a release: no decorators or
   `reflect-metadata`; `@tupik/core` keeps `dependencies: {}` and no `node:*`; ESM only.
4. Route-contract changes of the in-repo fixtures are checked by `pnpm contract:check`
   (`--fail-on-breaking`); a breaking diff requires a major and an updated baseline
   (`pnpm contract:snapshot`) in the same PR.

## Supported runtimes

Node.js **22.12+** and **24** (CI matrix). Bun and Cloudflare Workers through `@tupik/bun` / `@tupik/edge`
(smoke-tested outside CI). Do not use Node 24-only APIs (the floor is 22.12).

## Release procedure

1. `pnpm install --frozen-lockfile && pnpm typecheck && pnpm build && pnpm test && pnpm test:coverage`.
2. `pnpm changeset version`: consumes `.changeset/*.md`, bumps versions, writes `CHANGELOG.md`.
   Update `create-tupik` `VERSION`/`TUPIK_RANGE`, rerun `pnpm test`, commit as `chore(release): vX.Y.Z`.
3. Dry-run the artifacts (no registry access needed):
   ```bash
   for p in packages/*; do (cd "$p" && pnpm pack --pack-destination /tmp/tupik-packs); done
   ```
   For each tarball check: `dist/` with `.mjs`, `.d.ts` and `.d.mts`; `README.md` and `LICENSE`;
   no `workspace:` ranges in `package.json`; no tests, no source maps; `bin` files present.
   Install the tarballs in an empty project and run a smoke (app + driver + client + CLIs).
4. **Stop.** Publishing requires explicit maintainer authorization. Once given, publishing happens only via
   `release.yml` (changesets/action, npm Trusted Publishing/OIDC with provenance) on `main`, never
   from a workstation.

## Artifacts

Each tarball contains `package.json` (with `workspace:^` rewritten to the released `^x.y.z`), `README.md`,
`LICENSE` and `dist/` (ESM `.mjs` + `.d.ts`/`.d.mts`, minified, no source maps). `@tupik/openapi` additionally
ships `bin/contract-cli.mjs`; `create-tupik` ships only `dist/index.mjs` (its `bin`). `CHANGELOG.md` is not
packed (`files` is `["dist"]`); it lives in the repository next to each package.
