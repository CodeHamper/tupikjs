# Security policy

Tupik exists to make APIs harder to get wrong, so security reports get priority over feature work.

## Supported versions

Tupik has nine version lines (see [CHANGELOG.md](CHANGELOG.md)). Security fixes are released as a patch on the latest
minor of a line; older minors are not patched separately, so upgrade to the latest minor to receive them.

| Line | Packages | Supported |
| --- | --- | --- |
| `1.x` (core) | the 17 packages `@tupik/core`, `@tupik/schema`, `@tupik/node`, `@tupik/edge`, `@tupik/bun`, `@tupik/client`, `@tupik/openapi`, `@tupik/infra`, `@tupik/middleware`, `@tupik/testing`, `@tupik/env`, `@tupik/hono`, `@tupik/lint`, `@tupik/mcp`, `@tupik/password`, `@tupik/uws` and `create-tupik`; they share one version | latest `1.x` minor |
| `0.x` (`@tupik/pages`) | `@tupik/pages`, its own line | latest `0.x` minor |
| `0.x` (UI) | `@tupik/ui`, `@tupik/ui-motion`, `@tupik/ui-charts`, `@tupik/ui-icons` and `@tupik/ui-blocks`; they share one version | latest `0.x` minor |
| `0.x` (`@tupik/ui-native`) | `@tupik/ui-native`, its own line | latest `0.x` minor |
| `0.x` (`@tupik/ui-react`) | `@tupik/ui-react`, its own line | latest `0.x` minor |
| `0.x` (`@tupik/postgres`) | `@tupik/postgres`, its own line | latest `0.x` minor |
| `0.x` (`@tupik/redis`) | `@tupik/redis`, its own line | latest `0.x` minor |
| `0.x` (`@tupik/mobile`) | `@tupik/mobile`, its own line | latest `0.x` minor |
| `0.x` (`@tupik/mobile-updates`) | `@tupik/mobile-updates`, its own line | latest `0.x` minor |
| `0.x` (core, before 1.0.0) | the core packages at `0.2.x` and earlier | no |
| unreleased `main` | | best effort |

On `0.x`, a minor may change behaviour and types, and a caret range only follows patches (see the stability rules on
[tupik.org/docs/support](https://tupik.org/docs/support/)). Read the changelog of a new minor before you move to it.

## Reporting a vulnerability

Report privately through GitHub Security Advisories:
[github.com/CodeHamper/tupikjs/security/advisories/new](https://github.com/CodeHamper/tupikjs/security/advisories/new).

Please do not open a public issue, pull request or discussion for a vulnerability. Include:

- the affected package and version (or commit);
- a minimal app or request that reproduces the problem;
- what an attacker gains (data read, access bypassed, crash, ...);
- any fix you have in mind.

## What to expect

Tupik is maintained by a small team, so these are targets, not guarantees:

| Step | Target |
| --- | --- |
| Acknowledge the report | 5 business days |
| First assessment (confirmed or not, severity) | 10 business days |
| Fix released for a critical or high severity issue | 30 days |
| Fix released for a medium or low severity issue | 90 days |

We coordinate the disclosure date with you, publish a GitHub advisory with a CVE when it applies, and credit you
unless you prefer otherwise. If a deadline slips, we tell you why and when to expect the fix.

## Scope

In scope:

- every package in `packages/` (`@tupik/*` and `create-tupik`) and the projects `create-tupik` generates;
- a secure default that does not hold (see below), or a documented guarantee that can be bypassed;
- `tupik audit`, `tupik fuzz` or `tupik-lint` missing a case they document as covered;
- the Agent Skill (`skills/tupik`) or a documentation example that teaches an insecure pattern.

Out of scope:

- bugs in your own handlers that Tupik does not claim to catch (for example a query scoped by the wrong id);
- options that turn a protection off on purpose (`response: 'off'`, `allowMissingSecretInDev`, `secure: false`);
- vulnerabilities in third-party dependencies or runtimes (please report them upstream; tell us if Tupik makes
  them reachable);
- denial of service that needs traffic volume rather than a flaw (use `rateLimit`, `bodyLimit` and `timeout`);
- the content of the tupik.org site, except code examples.

## What Tupik guarantees by default

These hold without configuration. A case where one does not hold is a vulnerability.

- **Access:** a route without `access` does not compile and `register` throws; nothing is public by omission.
  `access.owner` answers 404 to a principal that does not own the record, before the handler runs.
- **Input:** declared `body`, `query`, `params` and `headers` are validated before the handler; failures answer
  400 without internal messages. A validator that throws becomes a generic 500. JSON bodies above 1 MiB get a 413.
- **Output:** in what a handler returns or passes to `ctx.json`, fields the response schema of that status does not
  declare are cut, and fields a response schema of the route classifies `secret` are removed in every `response` mode.
  A response built by hand does not go through this: see the table below.
- **Errors:** unexpected exceptions answer a generic 500; stack traces and messages are not sent unless
  `exposeErrors` is set.
- **Node driver:** a `Host` header that could change the routed path is rejected with 400.
- **Middleware:** `rateLimit` refuses to start without a trusted client key (`trust` or `keyGenerator`); `jwt`
  requires `exp` and a secret of at least 32 bytes; `csrf` binds its token to the session and uses a `__Host-`
  cookie; `cors` throws on `'*'` with credentials; cookies are `Secure`, `HttpOnly` and `SameSite=Lax`; sessions
  and API keys are stored only as hashes; webhook signatures are compared in constant time; `captcha` fails
  closed; `tenant` cannot be created without `verify`.
- **Logs and traces:** the loggers redact credentials and cookies at any depth and mask IP addresses; traces
  respect the route's data classes.
- **Environment:** `@tupik/env` refuses to start with a missing or invalid variable and never prints secret values.
- **Supply chain:** `@tupik/core` has zero runtime dependencies and no `node:*` imports.

### What each guarantee assumes and does not cover

| Guaranteed | Assumed | Not covered |
| --- | --- | --- |
| Every route has an access rule | | Whether it is the right rule. `tupik contract check --fail-on-weakening` reports a rule that became looser than the baseline |
| `access.owner` hides the record of someone else | The `owner` function returns the real owner of the record the handler uses | Lists, and other queries inside the handler |
| Declared input is validated | The schema states the limits you need | Parts without a schema, and bodies the handler reads from `ctx.req` |
| Undeclared response fields are cut | The status has a schema whose fields can be read (`tupik audit` reports the others as `response-not-shaped`), and `response` is not `'off'` | A status without a schema; the hand-built responses of the next row |
| `secret` fields are removed | The field is classified in a response schema of the route | `new Response`, `Response.json`, `ctx.text`, `ctx.html`, `ctx.stream`, a returned string, the `details` of an `HttpError`, and a copy of the value under another name |
| `rateLimit` needs a client key | `trust` names the proxy that is really in front of the app | Distributed traffic |

`pii` and `health` do not cut anything from a response: a declared field with one of these classes is sent to whoever
passes `access`. The classes feed `tupik audit`, `tupik fuzz`, the data map, OpenAPI and traces, and `@tupik/mcp`
removes those fields by default.
