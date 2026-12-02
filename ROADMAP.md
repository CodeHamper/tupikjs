# Roadmap after 1.0

Tupik is an API framework where the security rules people forget (access, ownership, validation, personal data,
rate limits) are enforced by types, startup checks and CI tools, on Node.js, Bun and Cloudflare Workers.
Version 1.0.0 is on npm (`npm install @tupik/core` or `pnpm add @tupik/core`). This file lists how versions work
from now on, what comes next and what is deliberately out of scope.

## Where we are

`1.0.0`, published on npm on 2026-12-02 with the source at
[github.com/CodeHamper/tupikjs](https://github.com/CodeHamper/tupikjs). It ships required access rules with
owner checks, data classes and response shaping, a typed error catalog, the SaaS middleware set (sessions, CSRF,
tenants, rate limits with shared stores, webhooks, idempotency, API keys, audit, tracing), `tupik audit`,
`tupik fuzz`, `tupik-lint`, the personal data map, OpenAPI 3.1 and a typed client, `@tupik/env`,
`@tupik/password`, `@tupik/mcp`, `@tupik/hono`, and `create-tupik` with `AGENTS.md`, `llms.txt` and the Agent
Skill. The full list is in the [changelog](CHANGELOG.md).

## Version policy

All `@tupik/*` packages and `create-tupik` keep one shared version and follow [semver](https://semver.org/):

| Bump | Meaning |
| --- | --- |
| **patch** `1.0.Z` | Bug and security fixes, performance, docs. Nothing a correct program can observe changes. |
| **minor** `1.Y.0` | New exports, options, middlewares or packages. Existing code keeps compiling and behaving the same. |
| **major** `X.0.0` | Any break, at runtime **or** in the types (a program that compiled and now fails to compile). |

- A secure default never gets weaker in a minor or a patch. Making a default stricter because the old one was
  unsafe is a security fix: it ships in a patch or minor with a clear note and an explicit opt-out.
- Deprecations are announced in a minor, keep working until the next major and say what to use instead.
- Security fixes go to the latest `1.x` minor (see [SECURITY.md](SECURITY.md)).

## Next

| Item | What it means |
| --- | --- |
| `@tupik/uws` | Optional driver on uWebSockets.js for Node servers that need more throughput. Not a dependency of anything else. |
| Benchmark on Cloudflare Workers | A fair, reproducible comparison with Hono on Workers (same app, same region, published method and date). |
| `@tupik/password` on real Workers | Run Argon2id on deployed Workers, measure CPU time per profile and document the limits of each plan. |
| WebSocket upgrade in `@tupik/node` | Accept WebSocket upgrades in the Node driver, with the same access rules as HTTP routes. |
| External security audit | An independent review of `@tupik/core`, the access engine and the security middleware, with the report published. |
| Deno and Fastly | Test the `@tupik/edge` fetch handler on Deno and Fastly Compute and support them officially, or ship adapters if needed. |
| Lower type cost | Bring the worst typed-app case (500 routes, object handlers) back under 120k instantiations. The CI gate was raised to 130k for 1.0 after typed errors and typed access landed. |
| More stores and presets | New session, rate limit and webhook presets as real users ask for them. |

## Out of scope

- **Benchmark races.** Throughput targets are not a goal by themselves; the router stays fast and measured, and
  performance work focuses on the driver and validation costs that real requests pay.
- **Build-time code generation.** Types come from inference; no codegen step.
- **Decorators and reflection.** Not now, not later.
