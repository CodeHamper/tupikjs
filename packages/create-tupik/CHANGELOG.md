# create-tupik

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
