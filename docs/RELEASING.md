# Releasing Tupik

This document is the release policy for the publishable packages of this monorepo. **Publishing to npm,
pushing tags and pushing release commits are separate actions that each require explicit authorization
from the maintainer.** Nothing in this document or in CI publishes on its own initiative outside the
`release.yml` workflow, and that workflow only publishes from `main` of `CodeHamper/tupikjs`, after the
maintainer merges the "Version Packages" pull request.

## Packages

Published (all `license: MIT`, `publishConfig.access: public`, `files: ["dist"]`, plus `bin` where a CLI exists):

| Package | Notes |
| --- | --- |
| `@tupik/core` | `dependencies: {}`: must stay zero-dependency and free of `node:*` imports |
| `@tupik/schema`, `@tupik/node`, `@tupik/edge`, `@tupik/bun`, `@tupik/client`, `@tupik/middleware`, `@tupik/testing` | depend on `@tupik/core` via `workspace:^` |
| `@tupik/openapi` | ships the `tupik-contract` bin (`bin/contract-cli.mjs`) and the `./cli` export |
| `@tupik/infra` | zero dependencies, no `node:*` |
| `@tupik/env`, `@tupik/hono`, `@tupik/mcp` | `@tupik/hono` has `hono` as a peer dependency |
| `@tupik/uws` | depends on `@tupik/core` and `@tupik/node`; `uWebSockets.js` is a peer dependency installed from its GitHub tag |
| `@tupik/lint` | ships the `tupik-lint` bin; depends on `oxc-parser` |
| `@tupik/password` | ships the Argon2id `.wasm` and the `./workers` entry |
| `create-tupik` | CLI only (`bin`), no `exports` |
| `@tupik/pages` | the page framework (Preact SSR, islands, static build); its own version line, first published by hand at 0.1.0, released by CI since |
| `@tupik/ui`, `@tupik/ui-motion`, `@tupik/ui-charts`, `@tupik/ui-icons`, `@tupik/ui-blocks` | the Tupik UI packages (second lockstep group, see below); first published by hand at 0.1.0 on 2026-12-06, released by CI since |
| `@tupik/postgres` | PostgreSQL stores for the middlewares; its own version line, outside both groups; no dependencies, and the types it takes from `@tupik/middleware` are copied into its declarations; first published by hand at 0.1.0 on 2026-12-23, released by CI since |
| `@tupik/redis` | Redis stores for the middlewares; its own version line, outside both groups; no dependencies, like `@tupik/postgres`. First published by hand at 0.1.0 on 2026-12-24 (UTC), released by CI since |
| `@tupik/mobile` | session, streams, links and update hook for React Native; its own version line, outside both groups; depends on `@tupik/client`; first published by hand at 0.1.0 on 2026-12-26, released by CI since 0.2.0. The mobile template of `create-tupik` installs it |
| `@tupik/mobile-updates` | update server and publishing CLI (`tupik-updates` bin); its own version line, outside both groups; depends on `@tupik/core`, `@tupik/schema` and `@tupik/mobile`. First published by hand at 0.1.0 on 2026-12-26, released by CI since 0.1.1. It uses the manifest format of `@tupik/mobile` |
| `@tupik/ui-native` | React Native theme and components; its own version line, outside both groups; `react` and `react-native` are peer dependencies, `react-native-svg` an optional one (only for `./icons`); first published by hand at 0.1.0 on 2026-12-22, released by CI since |
| `@tupik/ui-react` | React components and hooks over `@tupik/ui`; its own version line, outside both groups; depends on `@tupik/ui`; `react` is a peer dependency and `react-dom` an optional one. First published by hand at 0.1.0 on 2026-12-27, released by CI since 0.1.1 |

Never published: the examples, `@tupik/docs` (site) and `benchmarks` (the last two `private` and in `.changeset/config.json#ignore`).

## Versioning: two lockstep groups (`fixed`)

The 17 core packages share one version, and the 5 `@tupik/ui*` packages share another (`.changeset/config.json#fixed`,
two arrays). Reason for the core group: `create-tupik` scaffolds projects with a single caret range (`^1.0.0`) for
`@tupik/core`, the runtime adapter, `@tupik/openapi` and `@tupik/testing`. Mixed versions would make freshly scaffolded
projects resolve versions that do not match each other. The UI group moves on its own, so a UI release does not bump
the framework and the reverse is also true. `@tupik/ui-native` is in neither group: it copies the tokens of `@tupik/ui`
at build time (its tests fail when they are out of date), so it only needs a release when its own output changes.
`@tupik/postgres` and `@tupik/redis` are in neither group: they are on 0.x and have no dependency on the core packages,
so a core release does not bump them. `@tupik/mobile` is in neither group either: it is on 0.x, and its caret range of
`@tupik/client` follows the core line without a release of its own. The same is true of `@tupik/mobile-updates`, except that a minor of
`@tupik/mobile` leaves its caret range, so it is released with it. `@tupik/ui-react` is in neither group and has a caret range of `@tupik/ui`,
which is on 0.x too: a patch of the UI group stays in the range, and a minor releases `@tupik/ui-react` with it.

`create-tupik`'s `VERSION` (`src/cli.ts`) and `TUPIK_RANGE` (`src/templates.ts`) must equal the released
version; both are asserted by the `create-tupik` test suite. The release pull request updates them
automatically (`.github/scripts/version-packages.mjs`); a bare `pnpm changeset version` does not, so `pnpm test`
fails until they are updated in the same commit.

## Semver policy (1.x)

The public policy is the support and stability page of the site, [tupik.org/docs/support](https://tupik.org/docs/support/)
(source: `apps/docs/src/data/content/support.ts`): semver for 1.x, the rules for the packages on 0.x, the runtime matrix
and where to report. It is the source for users; this section and "Supported runtimes" below restate it for
maintainers. A change to either one updates the page in the same pull request.

Tupik has been stable since `1.0.0` (2026-12-02). Caret ranges (`^1.0.0`) accept every `1.x` release, so a minor or a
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
   an empty changeset: `pnpm changeset --empty`. The release workflow drops empty changesets before
   versioning, so they never count as a pending release.
3. Architecture rules are part of the contract and are never relaxed by a release: no decorators or
   `reflect-metadata`; `@tupik/core` keeps `dependencies: {}` and no `node:*`; ESM only.
4. Route-contract changes of the in-repo fixtures are checked by `pnpm contract:check`
   (`--fail-on-breaking --fail-on-weakening`); a breaking diff requires a major and an updated baseline
   (`pnpm contract:snapshot`) in the same PR. A `WEAKENED` line means the core reports a weaker protection for
   the same routes: fix it, or update the baseline and say why in the PR.
5. A change to a check (`tupik audit`, `tupik fuzz`, `tupik-lint`, the access tests, the contract diff) is tested by
   breaking something on purpose and seeing the check refuse it. The table in
   `packages/testing/src/__tests__/planted-defects.test.ts` states which tool notices which planted defect, the misses
   included; a row that gets worse fails CI. Never loosen a rule, a row or a security test to make CI pass.

### Support windows

The same table is on the support page; change both together (a test compares them cell by cell). Dates are the day,
in UTC, the first version was published on npm.

| Line | First release | Gets fixes until | Where the fixes land |
| --- | --- | --- | --- |
| Core before 1.0 | not published on npm | 2026-12-02 (ended with 1.0.0) | nowhere: move to 1.x |
| Core 1.x (current) | 2026-12-02 | no end date set | the latest 1.x minor. The window of a minor ends when the next one is released |
| Core 2.x | no date set | - | does not exist yet |
| `@tupik/pages` 0.x | 2026-12-06 | no end date set | the latest 0.x minor |
| Tupik UI 0.x | 2026-12-06 | no end date set | the latest 0.x minor |
| `@tupik/ui-native` 0.x | 2026-12-22 | no end date set | the latest 0.x minor |
| `@tupik/postgres` 0.x | 2026-12-23 | no end date set | the latest 0.x minor |
| `@tupik/redis` 0.x | 2026-12-24 | no end date set | the latest 0.x minor |
| `@tupik/mobile` 0.x | 2026-12-26 | no end date set | the latest 0.x minor |
| `@tupik/mobile-updates` 0.x | 2026-12-26 | no end date set | the latest 0.x minor |
| `@tupik/ui-react` 0.x | 2026-12-27 | no end date set | the latest 0.x minor |

There is no LTS line. Before releasing a 2.0.0, the maintainer decides how long 1.x still gets fixes and writes the date
here, on the support page and in `SECURITY.md`.

## Supported runtimes

Public version, with the level of verification of each runtime: [tupik.org/docs/support](https://tupik.org/docs/support/).

Node.js **22.12+** and **24** (CI matrix) for the published packages and for the site (`apps/docs`, never
published), which is also the root `engines` floor. Bun and Cloudflare Workers through `@tupik/bun` / `@tupik/edge`:
the `runtime-smoke` CI job runs the `api-bun` template on Bun and the `api-workers` template on workerd (`wrangler dev
--local`) and sends real requests to them (`scripts/templates/smoke.mjs`); the job is not a required check yet. Do not use Node 24-only APIs (the floor is 22.12).

## Release procedure (CI)

Releases are published only by `.github/workflows/release.yml` on `main` of `CodeHamper/tupikjs`, through
npm Trusted Publishing (OIDC) with provenance. There is no `NPM_TOKEN` anywhere: npm exchanges the job's
GitHub OIDC token for a short-lived publish token. Nothing is ever published from a workstation.

Flow: **Version Packages pull request** (changesets/action).

1. Contributors merge pull requests with changesets (`.changeset/*.md`).
2. On every push to `main`, `release.yml` runs `changesets/action`. With pending changesets it opens or updates
   the pull request **`chore(release): version packages`**, whose single commit runs
   `.github/scripts/version-packages.mjs`: `changeset version` (bumps the 17 core packages and the 5 UI packages, each
   group in lockstep, writes the
   `CHANGELOG.md` files) plus the update of `create-tupik`'s `VERSION` and `TUPIK_RANGE` and the site's `VERSION`,
   then regenerates `templates/` (`scripts/templates/sync.mjs`) and the `package-lock.json` of the templates whose
   Dockerfile runs `npm ci` (`scripts/templates/lockfiles.mjs`). Their `@tupik/*` entries point at the registry
   tarballs of the new versions, without an integrity hash, so those images build once the publish finishes.
   The job stops there.
3. **Merging that pull request is the release decision** and requires explicit maintainer authorization.
   GitHub does not start other workflows for a pull request opened with `GITHUB_TOKEN`. With the release GitHub
   App configured (see "Release GitHub App" below) the pull request is opened with the App's token and CI and
   CodeQL run on it as ordinary pull request events; without it, the release job dispatches `ci.yml` and
   `codeql.yml` on the pull request branch itself, so the required checks below report on its head commit.
4. The push of the merge runs `release.yml` again. With no changesets left, `.github/scripts/publish.mjs --check`
   asks npm which package versions are missing. None missing: the job ends without doing anything (this is
   every ordinary push to `main`). Something missing: `pnpm typecheck`, `pnpm build`, `pnpm test`, then each
   missing package is packed with `pnpm pack` (rewrites `workspace:^`) and published with
   `npm publish <tarball> --access public --provenance` (`@tupik/core` first). The git tags (`<name>@<version>`)
   are created by `changeset tag` and pushed only after a complete publish. Then `.github/scripts/github-releases.mjs`
   creates one GitHub Release for the train: one per line that got a new version and has no release covering it yet
   (core fixed group, `@tupik/pages`, UI group, `@tupik/ui-native`, `@tupik/ui-react`, `@tupik/postgres`, `@tupik/redis`, `@tupik/mobile`, `@tupik/mobile-updates`, in that anchor priority). The notes come from each
   package's `CHANGELOG.md` for that version, skipping packages whose entry only lists dependency bumps. The release is
   anchored on the tag of the first uncovered line (for example `@tupik/core@1.7.0`) and carries a
   `<!-- tupik-release:... -->` marker in the body.
5. A partial failure is safe to repeat: rerun the workflow (`workflow_dispatch`, or "Re-run" in the Actions tab);
   it publishes only what is still missing. Tags are created on such a re-run too, so a run whose publish finished
   but whose tag push failed is recovered by the re-run. `changeset tag` creates only the missing tags, and the
   GitHub Release step skips any line/version already named in an existing release body marker. A manual dispatch
   from `main` also creates a missing release for the current versions (for example after a historical gap).
6. A brand-new package (see "A new package") is reported as failed by the run that first finds it unpublished:
   `publish.mjs` lists it and the job exits 1, after publishing every other package.

Why not `changeset publish`: in a pnpm workspace it runs `pnpm publish`, and pnpm (10.x, pinned in
`packageManager`) does not support Trusted Publishing. Trusted Publishing needs npm CLI 11.5.1+ on Node 22.14+;
the release job runs Node 24 and checks that its bundled npm is 11.5.1 or later (nothing is installed). It works only
on GitHub-hosted runners, and `repository.url` of every `package.json` must be exactly
`https://github.com/CodeHamper/tupikjs.git` (it is).

Optional local dry run of the artifacts before merging the version pull request (no registry access needed):

```bash
for p in packages/*; do (cd "$p" && pnpm pack --pack-destination /tmp/tupik-packs); done
```

For each tarball check: `dist/` with `.mjs`, `.d.ts` and `.d.mts`; `README.md` and `LICENSE`; no `workspace:`
ranges in `package.json`; no tests, no source maps; `bin` files present.

### Release GitHub App (optional, recommended)

The "Version Packages" pull request gets its CI and CodeQL checks without a manual nudge in both setups:

- **Without the App**, `changesets/action` pushes the pull request with `GITHUB_TOKEN`, and GitHub starts no
  `pull_request` workflow for a push made with that token. `workflow_dispatch` is the one event the token may still
  start, so the release job (which holds `actions: write` for this) reads the head branch of the pull request
  (`gh pr view`) and runs `gh workflow run ci.yml` and `gh workflow run codeql.yml` on it. The checks report on the
  head commit of the pull request, under the `workflow_dispatch` event. Jobs that run only for `pull_request` events
  (the `changeset` job of CI) are skipped in those runs.
- **With the App**, the pull request is opened with the App's token, GitHub starts `ci.yml` and `codeql.yml` as
  ordinary `pull_request` events, and the release job skips the dispatch.

To set up the App:

1. GitHub, organization settings, Developer settings, GitHub Apps, **New GitHub App**: any name (for example
   `tupik-release`), no webhook, repository permissions **Contents: Read and write** and **Pull requests: Read
   and write**, installable only on this account. Create it, generate a **private key** (a `.pem` file).
2. Install the App on `CodeHamper/tupikjs` only.
3. In the repository settings: variable **`RELEASE_APP_ID`** (the App ID) and secret
   **`RELEASE_APP_PRIVATE_KEY`** (the whole `.pem`).

`release.yml` then mints a short-lived token with `actions/create-github-app-token` for `changesets/action`. Without
the variable it falls back to `GITHUB_TOKEN` and dispatches the checks as described above.

## One-time setup on npmjs.com (maintainer)

Each of the 29 publishable packages needs its own trusted publisher (the 17 core packages, `@tupik/pages`, the 5
`@tupik/ui*` packages of the UI group, `@tupik/ui-native`, `@tupik/ui-react`, `@tupik/postgres`, `@tupik/redis`, `@tupik/mobile` and `@tupik/mobile-updates`). Values (case sensitive, exactly as written):

| Field | Value |
| --- | --- |
| Publisher | GitHub Actions |
| Organization or user | `CodeHamper` |
| Repository | `tupikjs` |
| Workflow filename | `release.yml` (file name only, not the path) |
| Environment name | leave empty (the workflow uses no GitHub environment) |
| Allowed actions | **npm publish** must be enabled (configurations created since September 2026 default to stage publish only, which would wait for manual approval) |

Packages: `@tupik/core`, `@tupik/schema`, `@tupik/node`, `@tupik/edge`, `@tupik/bun`, `@tupik/uws`, `@tupik/hono`,
`@tupik/client`, `@tupik/openapi`, `@tupik/middleware`, `@tupik/infra`, `@tupik/testing`, `@tupik/env`,
`@tupik/lint`, `@tupik/mcp`, `@tupik/password`, `create-tupik`, `@tupik/ui`, `@tupik/ui-motion`, `@tupik/ui-charts`,
`@tupik/ui-icons`, `@tupik/ui-blocks`, `@tupik/pages`, `@tupik/ui-native`, `@tupik/ui-react`, `@tupik/postgres`,
`@tupik/redis`, `@tupik/mobile`, `@tupik/mobile-updates`.

### On the website

For each package: `https://www.npmjs.com/package/<name>/access` (Settings tab), section **Trusted Publisher**,
choose **GitHub Actions**, fill in the table above, save.

### From the command line (npm 11.15.0 or later)

Requires 2FA on the account and an interactive `npm login` (not a granular token with 2FA bypass). The first
call asks for 2FA; tick "skip two-factor authentication for the next 5 minutes" to let the loop finish:

```bash
npm install -g npm@latest   # needs npm >= 11.15.0 for `npm trust`
npm login
for pkg in @tupik/core @tupik/schema @tupik/node @tupik/edge @tupik/bun @tupik/uws @tupik/hono @tupik/client \
  @tupik/openapi @tupik/middleware @tupik/infra @tupik/testing @tupik/env @tupik/lint @tupik/mcp \
  @tupik/password create-tupik @tupik/ui @tupik/ui-motion @tupik/ui-charts @tupik/ui-icons @tupik/ui-blocks \
  @tupik/pages @tupik/ui-native @tupik/ui-react @tupik/postgres @tupik/redis @tupik/mobile @tupik/mobile-updates; do
  npm trust github "$pkg" --repo CodeHamper/tupikjs --file release.yml --allow-publish --yes
  sleep 2
done
npm trust list @tupik/core   # check one
```

npm allows one configuration per package through `npm trust`; to replace one, `npm trust list <pkg>` for its
id, then `npm trust revoke <pkg> --id=<id>`. npm does not validate the configuration when saved: a mistake
shows up only as an authentication error at publish time. A new configuration must be used in a successful
publish within 2 days, or it expires (create it shortly before merging the first version pull request).

### A new package

npm only accepts a trusted publisher for a package that already exists, so the first version of a new package
is published by hand and then linked. The release workflow publishes every other package, then fails listing the
new one. From a clean checkout of the released `main`:

```bash
pnpm install --frozen-lockfile && pnpm --filter <name>... build
# `pnpm pack` turns `workspace:^` into real ranges; a bare `npm publish` in the folder would not.
cd packages/<dir> && pnpm pack --pack-destination /tmp
npm publish /tmp/<tarball>.tgz --access public   # browser approval, once
npm trust github <name> --repo CodeHamper/tupikjs --file release.yml --allow-publish --yes
```

Before the publish, check that the `@tupik/*` versions in the tarball's `package.json` are on npm. After it, run the failed release job again
("Re-run" in the Actions tab, or `workflow_dispatch` on `main`): nothing is left to publish, so it only creates the tags, the
GitHub Release and the SBOM, which the failed run did not get to.

From the next release on, CI publishes it like the others.


### After the first successful CI release

For each package, Settings → **Publishing access** → "Require two-factor authentication and disallow tokens",
then revoke any npm automation token that still exists. No GitHub secret is needed for releases.

## Branch protection on `main` (maintainer)

Required status checks (job names of `.github/workflows/ci.yml`, as GitHub shows them):

- `verify (Node 22)`
- `verify (Node 24)`
- `bench`
- `types`
- `contract`
- `examples (Node 22)`
- `examples (Node 24)`

Not required: `changeset`, which fails on a pull request that changes `packages/**` without a changeset. A red one does not
block the merge, so look at it before merging. It runs on pull requests only, which is where branch protection evaluates it.

Not required yet: `postgres (15)` and `postgres (19)`, which run `@tupik/postgres` on real servers,
`redis (6.2)` and `redis (8)`, which do the same for `@tupik/redis`, `mobile-template`, which
installs and bundles the output of `create-tupik --template mobile`,
`codeql` (`.github/workflows/codeql.yml`, see "Code scanning" in [CONTRIBUTING.md](../CONTRIBUTING.md#code-scanning)), and
`runtime-smoke (node)`, `runtime-smoke (bun)` and `runtime-smoke (workers)`, added on 2026-12-15. The
comment on the job in `ci.yml` has the date to make them required if they stay green.

For code scanning, require `codeql` and not `CodeQL`. `codeql` is the job, and fails only on SARIF `error` findings or when
the analysis fails. `CodeQL` is the check GitHub creates after the upload: by default it also fails on a new alert of security
severity `high` or `critical`, whatever its SARIF level. On 2026-12-27 the analysis had 55 warnings and no error, and 54 of
the warnings were `high` (the other was `medium`), so `CodeQL` can go red on a warning that the gate accepts. It also depends
on the upload, which does not happen on a pull request from a fork.

Renaming a job removes it from the protection silently; the comment at the top of `ci.yml` says so.

## Dependencies

`.github/dependabot.yml` opens weekly npm pull requests (minor and patch grouped into development and
production groups; majors of `typescript` ignored, internal `@tupik/*` never touched) and monthly GitHub Actions
pull requests. Dependency bumps of published packages still need a changeset when they change what a package ships.

GitHub Actions in `.github/workflows/` are pinned by full commit SHA, with the release in a trailing comment
(`uses: actions/checkout@<sha> # v7.0.1`). Dependabot proposes the new SHA and keeps the comment; review the
release notes of the new version before merging, since the release job holds `id-token: write`. Do not pin to
a moving tag such as `@v7`.

Tools the workflows install are pinned too: Bun through `oven-sh/setup-bun` with an exact `bun-version`, and the
native TypeScript compiler of the `types-native` job through `.github/ts-native/package-lock.json` (`npm ci`, outside
the pnpm workspace). To move that compiler, change the exact version in `.github/ts-native/package.json` and run
`npm install --package-lock-only --ignore-scripts --prefix .github/ts-native`.

## Artifacts

Each tarball contains `package.json` (with `workspace:^` rewritten to the released `^x.y.z`), `README.md`,
`LICENSE` and `dist/` (ESM `.mjs` + `.d.ts`/`.d.mts`, readable and not minified, since the consumer's bundler minifies; the core's JS drops its comments; no source maps). `@tupik/openapi` additionally
ships `bin/contract-cli.mjs`; `create-tupik` ships only `dist/index.mjs` (its `bin`). `CHANGELOG.md` is not
packed (`files` is `["dist"]`); it lives in the repository next to each package.

## SBOM

Every release has a software bill of materials, `sbom.spdx.json`, in SPDX 2.3 JSON. After the publish, the tags and
the GitHub Release, `release.yml` runs `scripts/generate-sbom.mjs`, uploads the file as the `sbom` artifact of the run
and attaches it to the GitHub Release. A re-run attaches it when it is missing and never replaces it.

```bash
gh release download '@tupik/core@<version>' --repo CodeHamper/tupikjs --pattern sbom.spdx.json
pnpm sbom --out sbom.spdx.json   # the same document from a checkout, after pnpm install (--version overrides its version)
```

The release tag is the anchor of the train (step 4 of "Release procedure"), which is not always `@tupik/core`.

Contents: every published package at its current version, every package resolved in `pnpm-lock.yaml` (with its purl,
download location and SHA-512) and the relationships between them. Only `DEPENDS_ON` and `OPTIONAL_DEPENDENCY_OF`,
followed from a published package, reach what `npm install` brings in; `PROVIDED_DEPENDENCY_OF` is a peer dependency,
and `DEV_DEPENDENCY_OF` is tooling of this repository, the site, the examples and the benchmarks. The document is named
after the version of `@tupik/core` and its namespace has the commit; two runs on the same commit and install differ
only in `created`, or in nothing with `SOURCE_DATE_EPOCH` set.

Limits:

- Dependency versions are the ones in the lockfile, which CI tested. An application resolves the published ranges itself.
- Licenses come from the installed manifests: a binary of another platform is not installed, so its license is
  `NOASSERTION`. So is `licenseConcluded` of every third-party package, since nobody reviews them one by one. A license
  id the script does not know is reported in the log and also becomes `NOASSERTION`: add it to `LICENSES`.
- The published tarballs have no checksum in the document (npm provenance covers them), and code or assets copied into
  a package without being a dependency are not listed.
