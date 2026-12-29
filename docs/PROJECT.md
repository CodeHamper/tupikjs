# Tupik: project brief

This document is the canonical summary of the Tupik project for evaluations, grant and support-program
applications, and anyone who needs the facts in one place. Everything below is verifiable in this repository or
on the public site. Legal, financial, customer and usage information must be filled in by the maintainer only
when verified by primary records.

## Facts

| Item | Value |
| --- | --- |
| Project | Tupik, a TypeScript web framework that is secure by construction |
| Website | [tupik.org](https://tupik.org/) |
| Documentation | [tupik.org/docs](https://tupik.org/docs/) |
| Repository | [github.com/CodeHamper/tupikjs](https://github.com/CodeHamper/tupikjs) |
| License | [MIT](../LICENSE) |
| Copyright | 2026 Carlos Alberto Barbosa Stenzel / Tupik Contributors |
| Maintainer | Carlos Alberto Barbosa Stenzel |
| Published packages | 29 publishable packages on npm: `@tupik/*` and `create-tupik` ([npm org](https://www.npmjs.com/org/tupik)) |
| First stable release | `1.0.0` on 2026-12-02 (core line; see [support policy](https://tupik.org/docs/support/)) |
| Changelog | [../CHANGELOG.md](../CHANGELOG.md) and per-package changelogs |
| Release policy | [RELEASING.md](RELEASING.md) |
| Support policy | [tupik.org/docs/support](https://tupik.org/docs/support/) and [../SECURITY.md](../SECURITY.md) |

The core packages are on `1.x` semver and share one version number. `@tupik/pages`, the UI packages,
`@tupik/ui-native`, `@tupik/ui-react`, `@tupik/postgres`, `@tupik/redis`, `@tupik/mobile` and
`@tupik/mobile-updates` are on `0.x`, where a minor release may change the API.

## Short description

Tupik is a TypeScript web framework that is secure by construction for APIs, pages and apps. Every route
declares who may call it, validates its input and classifies the sensitive data it handles, so an API does not
leak data by omission, even when the code is written with the help of an AI coding assistant.

## Long description

Tupik treats the rules people forget, such as authorization, input validation, handling of sensitive data and
rate limits, as part of the type system, the runtime and the checks in continuous integration. A route without an
access rule does not compile and is rejected at startup. Public routes are declared explicitly as
`access: 'public'`, never by omission. Owner checks built into the access rule answer `404` to anyone who does not
own the record (broken object level authorization, or BOLA), before the handler runs.

Fields marked `pii`, `health` or `secret` are tracked by the audit and the data map, masked in traces, and
classified fields that a response schema does not declare or marks as `secret` are removed from what a handler
returns or passes to `ctx.json`. Validation applies to declared `body`, `query`, `params` and `headers` before
the handler. Errors are declared once with a typed catalog and raised with `ctx.fail`, so clients get the union
of error codes. The framework stays small and portable: TypeScript strict types, native ESM, no decorators and
no reflection metadata, with a zero-dependency core that imports no `node:*` module.

## Problem

APIs leak data by omission. A route without a rule becomes public by default, a forgotten owner check exposes
another user's record, a field added to a database row shows up in a response nobody reviewed, and an unexpected
exception sends internal details to the client. These problems are easy to introduce and expensive to catch in
review. AI-assisted development amplifies them: an assistant can write plausible code quickly, but it does not
remove the need for the guarantee to live in types, runtime and CI rather than in a person's memory.

## Solution and differentiators

- **Mandatory access rules.** `access` is required by the types and checked again at startup. Public is always an
  explicit decision.
- **Owner checks with 404.** `access: { owner }` hides records a principal does not own, addressing BOLA at the
  route boundary.
- **Data classification.** Fields are classified as `pii`, `health` or `secret`. The classes feed audit, data
  mapping, OpenAPI and traces; undeclared fields and `secret` fields are cut from handler return values and
  `ctx.json`.
- **Typed error catalog.** Errors are defined once and raised through `ctx.fail`; clients see typed codes.
- **Checks beyond the handler.** `tupik audit`, `tupik scan`, `tupik fuzz`, `tupik-lint`, generated access tests
  and route-contract checks cover what types cannot.
- **Architecture rules as contract.** ESM only, strict TypeScript, no decorators, no `reflect-metadata`, and a
  core with zero runtime dependencies and no `node:*` imports.
- **ESM and Web Standards.** The framework targets Node.js 22.12 or later, Bun and edge runtimes from one
  `app.fetch` interface.

## Ecosystem

The repository publishes 29 packages on npm. The table below groups them by role; package directories live under
[`packages/`](../packages).

| Area | Packages |
| --- | --- |
| Core and API | `@tupik/core` (router, modules, access rules, data classes, error catalog; zero dependencies), `@tupik/schema` (Standard Schema validation and precompiled validators), `@tupik/middleware` (sessions, CSRF, tenants, rate limits, webhooks, idempotency and more), `@tupik/hono` (mount a Tupik app inside an existing app of another framework) |
| Runtime drivers | `@tupik/node`, `@tupik/bun`, `@tupik/edge` and `@tupik/uws` |
| Storage stores | `@tupik/postgres` and `@tupik/redis` (idempotency keys, sessions, rate limits and deliveries with your own driver or client) |
| Client, contract and tooling | `@tupik/client` (typed client, SSE and WebSocket), `@tupik/openapi` (OpenAPI 3.1 and 3.2, audit, scan, data map and contract checks), `@tupik/testing` (in-process tests, generated access tests, fuzz), `@tupik/lint`, `@tupik/env`, `@tupik/mcp`, `@tupik/password` (Argon2id in WebAssembly), `@tupik/infra` (redacting logger, storage, tracing) |
| Pages | `@tupik/pages` (server rendering and islands on Tupik routes; loaders cut to declared props) |
| UI | `@tupik/ui` (zero-dependency CSS components and design tokens), `@tupik/ui-motion`, `@tupik/ui-charts`, `@tupik/ui-icons`, `@tupik/ui-blocks`, `@tupik/ui-react`, `@tupik/ui-native` |
| Mobile and updates | `@tupik/mobile` (session storage, streams, deep links and update hook for mobile apps) and `@tupik/mobile-updates` (self-hosted over-the-air update server, signed manifests, rollout, rollback and publishing CLI) |
| Scaffold | `create-tupik` (project scaffold with `AGENTS.md`, `llms.txt` and the Agent Skill) |

## Readiness for AI coding assistants

Tupik ships materials that teach assistants its rules: the Agent Skill in [`skills/tupik/`](../skills/tupik),
`llms.txt` and `llms-full.txt` generated from the skill, package READMEs and examples, and an `AGENTS.md` in
every project created by `create-tupik`. Configuration and startup errors are written to name the route or
option and explain how to fix it. AI assistants can write Tupik code, but the guarantees do not depend on the
assistant behaving well: they come from types, runtime checks and CI.

## Security and quality posture

- [SECURITY.md](../SECURITY.md) documents supported versions, reporting through GitHub Security Advisories,
  response targets, scope and what each default guarantee assumes.
- Code scanning runs CodeQL on pull requests, pushes to `main` and a weekly schedule; a SARIF gate fails the
  job on findings of level `error`. Supply-chain workflows pin actions and score repository hygiene.
- Tests run across the workspace with aggregate and per-package coverage floors; the router has a
  mutation-testing command. Behavioral tests include planted-defect checks proving that audit, fuzz, lint,
  access tests and contract checks notice the defects they claim to cover.
- Reference route contracts are checked in CI for breaking and weakened changes.
- Releases publish through a workflow with provenance and attach an SPDX SBOM. The repository builds on Node.js
  22 and 24 in CI, with 22.12 as the minimum.
- Changes to published packages require changesets; releases are cut by the maintainer through the version
  pull request described in [RELEASING.md](RELEASING.md).

## Community and governance

- [GOVERNANCE.md](../GOVERNANCE.md): roles, decision making, RFCs and release authority.
- [CONTRIBUTING.md](../CONTRIBUTING.md): setup, validation commands, non-negotiable rules and pull-request
  expectations.
- [SECURITY.md](../SECURITY.md): vulnerability reporting and supported versions.
- [CODE_OF_CONDUCT.md](../CODE_OF_CONDUCT.md): expected behavior and reporting.
- [SUPPORT.md](../SUPPORT.md): where to ask for help and what to include.
- [ROADMAP.md](../ROADMAP.md): current focus and next steps, with issues as the source of priority.
- [docs/rfcs/](rfcs/): RFCs for large changes.

## What support would accelerate

Generic areas where infrastructure, services or funding from open-source and startup support programs would
help, without implying any existing partnership:

- Build and CI infrastructure for the monorepo, matrices and release verification.
- Test environments for databases, queues and object storage used by the storage stores and examples.
- Real-device and cross-browser testing for the UI, Pages and mobile packages.
- Security tooling such as deeper static analysis, dependency and supply-chain scanning, and fuzzing capacity.
- Documentation, examples and migration guides, including translations or reviewed tutorials.
- Maintainer time to triage issues, review contributions and keep release cadence.

## Data that must come from the maintainer

This document does not state legal entity details, addresses, contact emails, revenue, funding, customers,
partners, download counts, stars, user counts, team size or usage metrics. If a program requires any of these,
the maintainer must add them only after checking the primary source; they are not implied by this repository.
