# Tupik roadmap

This is the public roadmap of Tupik. It describes current focus and likely next steps; it is not a promise of
dates, scope or delivery. The [issues](https://github.com/CodeHamper/tupikjs/issues) are the source of priority,
and the roadmap may change as issues, security findings and user reports arrive. For how decisions are made,
see [GOVERNANCE.md](GOVERNANCE.md).

## Current focus

### Stabilize and evolve Pages, UI, mobile and adapters

`@tupik/pages`, the UI packages (`@tupik/ui*`), `@tupik/ui-native`, `@tupik/ui-react`, `@tupik/mobile` and
`@tupik/mobile-updates` are on `0.x`. Work continues on their APIs, documentation and compatibility while keeping
the core packages on semver `1.x`. Runtime adapters keep the same behavior across supported runtimes, and
`@tupik/postgres` and `@tupik/redis` mature behind their existing store contracts.

### Routing and metadata consistency

Align routing, route metadata, access rules and response handling across the framework's layers, including
Pages routes and generated contracts, so the same route description is valid everywhere and tools such as audit,
scan and the router agree.

### Documentation, examples and migration

Expand guides, runnable examples and templates, and improve migration paths for existing applications and
content sites. Keep generated documentation (`llms.txt`, the Agent Skill copy, reference tables) in sync with
the packages.

### Security and supply chain

Continue strengthening the default guarantees, checks (`tupik audit`, `tupik scan`, `tupik fuzz`, `tupik-lint`,
access tests and contract checks), CodeQL and SARIF gate, release provenance and SBOM, and the coverage of
security rules in documentation and the Agent Skill.

### Validation on real devices and environments

Increase verification on real devices, browsers and runtimes, including mobile behaviors, browser APIs and
runtime-specific paths that unit tests cannot fully cover.

### Client-side data access and loading patterns

Improve client-side data access, lazy loading, route-level code and data loading, error handling and navigation
patterns, with consistent behavior between server rendering and client navigation.

### Accessibility and visual QA

Continue accessibility work across the UI packages and Pages output, including keyboard and focus behavior,
reduced motion, contrast, semantic markup and visual consistency across themes and directions.

## How to influence priorities

Open or comment on an issue with a concrete use case, a reproduction or a proposal. See
[CONTRIBUTING.md](CONTRIBUTING.md) and [SUPPORT.md](SUPPORT.md) for where to report bugs, features and security
issues. Security reports go privately through [SECURITY.md](SECURITY.md).
