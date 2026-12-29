# Tupik governance

Tupik is maintained by Carlos Alberto Barbosa Stenzel and contributors. This document describes how the project
makes decisions, who has which responsibilities and how changes to the project are handled. It is intentionally
simple and reflects the current practice of the repository.

## Roles

- **Contributor:** anyone who reports issues, reviews, documents, tests or opens pull requests. Contributors do
  not need any special permission.
- **Maintainer:** currently Carlos Alberto Barbosa Stenzel. The maintainer triages issues, reviews and merges
  pull requests, cuts releases and is responsible for architecture, security and the long-term direction of the
  project.

## Decision making

Most decisions are made in public in issues and pull requests. The project seeks consensus among participants in
the issue or pull request, with the maintainer making the final decision when there is no consensus or when a
decision is required. The maintainer has final authority over architecture, security matters and releases,
including whether a change fits the framework's guarantees and the non-negotiable rules in
[CONTRIBUTING.md](CONTRIBUTING.md).

The non-negotiable rules are not traded away in individual pull requests: `@tupik/core` keeps zero runtime
dependencies and no `node:*` imports, there are no decorators or `reflect-metadata`, strict TypeScript and native
ESM stay on, new options do not weaken defaults silently, and errors must teach how to fix a configuration
mistake.

## RFCs for large changes

Large changes, such as a new core abstraction, a breaking design change, a new security model or a significant
change to package contracts, should start with an RFC in [`docs/rfcs/`](docs/rfcs/). An RFC describes the problem,
the proposal, alternatives, security impact and compatibility impact. It is discussed in an issue or pull
request before implementation; acceptance is decided by the maintainer after public discussion.

Small fixes, documentation changes, tests and additive features that fit existing contracts can go directly to a
pull request.

## Releases

Releases are cut by the maintainer by merging the "Version Packages" pull request generated from changesets, as
described in [docs/RELEASING.md](docs/RELEASING.md). Contributors do not publish, push tags or push release
commits. Every change under `packages/` requires a changeset unless CI accepts an empty changeset for a
test-only change. Release mechanics, versioning policy and supported version lines live in
[docs/RELEASING.md](docs/RELEASING.md).

## Security

Security reports are handled privately through GitHub Security Advisories as described in
[SECURITY.md](SECURITY.md). They take priority over feature work, and public issues must not be used for
vulnerabilities.

## Code of conduct

Participation in this repository and in project spaces is governed by
[CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).

## Becoming a maintainer

There is no fixed promotion process. A contributor may be invited to become a maintainer by the current
maintainer after a sustained record of valuable contributions, careful review, good judgment on security and
compatibility, and respectful collaboration. New maintainers take on triage, review and release responsibilities
as agreed with the existing maintainer.

## Changes to this document

Changes to this governance document are proposed through a pull request and discussed publicly. The maintainer
decides whether to accept them.
