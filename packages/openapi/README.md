# @tupik/openapi

OpenAPI 3.1 and 3.2 generator for **Tupik** apps, built from the route metadata (`access`, data classes, error catalog),
plus the `tupik` CLI: security audit, personal data map (LGPD/GDPR) and contract snapshot/breaking-change check.

Documentation: [tupik.org/docs/openapi](https://tupik.org/docs/openapi/)

## Install

```bash
npm install @tupik/openapi @tupik/core
```

## Usage

```ts
import { createApp, createModule } from '@tupik/core';
import { diffContracts, generateOpenApiDocument, hasBreakingChanges, snapshotContract } from '@tupik/openapi';

const v1 = createApp().register(createModule('/users').get('/:id', { access: 'public', handler: (ctx) => ({ id: ctx.params.id }) }));
const v2 = createApp().register(createModule('/users').post('/', { access: 'public', handler: () => ({ created: true }) }));

const doc = generateOpenApiDocument(v1, { info: { title: 'Users', version: '1.0.0' } });
console.log(doc.openapi, Object.keys(doc.paths)); // 3.1.0 [ '/users/{id}' ]

const changes = diffContracts(snapshotContract(v1), snapshotContract(v2));
console.log(hasBreakingChanges(changes)); // true: GET /users/:id was removed
```

What the document gets from each route's metadata:

- `security`: `[]` on public routes, `[{ scheme: [] }]` when a principal is required, `[{}, { scheme: [] }]` for
  `auth: 'optional'` (`securityScheme`, or the only entry of `securitySchemes`). With several schemes, no
  `securityScheme` and no document-level `security`, the generator throws on the first route that takes its security
  from `access` instead of leaving it without `security`; with a document-level `security`, that route gets no
  `security` of its own and inherits it. `routeSecurity` overrides what `access` derives, but a public route
  (`auth: 'none'`) always gets `[]`, also when the resolver returns a requirement for it (before, a custom
  `routeSecurity` could replace that `[]`). `snapshotContract` records security by the same rule.
- `x-access` with the access kind (`public`, `authenticated`, `policy`, `owner`).
- `x-data-class` on every field classified with `classify` (`pii`, `health`, `secret`), also when the response is a
  derived schema (`s.array(User)`, a spread of `User.entries`, nesting; `z.array(User)` and `User.pick(...)` with Zod):
  the class lives on the field schema.
  A `secret` field loses its `default`, `examples` and `example` values, so a sample secret never reaches the document.
- `application/problem+json` responses for the route's `errors` and its access denials (401/403/404), with a
  `code` enum per status.

### OpenAPI 3.2 and event streams

The document is 3.1.0 unless `openapiVersion: '3.2.0'` asks for the newer version. Tools read every 3.2 patch release the
same way, so `3.2.0` is also right for 3.2.1. The two documents differ only for routes that answer Server-Sent Events:

```ts
import { createApp, createModule } from '@tupik/core';
import { generateOpenApiDocument } from '@tupik/openapi';
import * as s from '@tupik/schema/builders';

const Message = s.object({ text: s.string() });
const app = createApp().register(createModule('/events').get('/', { access: 'public', handler: () => new Response('data: {"text":"hi"}\n\n') }));

const doc = generateOpenApiDocument(app, {
  openapiVersion: '3.2.0',
  eventStream: (route) => (route.path === '/events' ? Message : undefined), // the JSON in `data` of each event
});
```

In 3.2 the 200 response has an `itemSchema` that describes each event, data classes included. In 3.1, which has no field for
it, the response says `text/event-stream` with text.

### CLI

```bash
# <module> must export the app as `default` or `app`
npx tupik scan ./dist/app.js --fail-on error
npx tupik scan ./dist/app.js --data-map-config privacy.json --baseline contract.json --format sarif --out scan.sarif
npx tupik audit ./dist/app.js --format sarif --out audit.sarif --fail-on error
npx tupik data-map ./dist/app.js --config privacy.json --out docs/data-map.md
npx tupik contract check ./dist/app.js --baseline contract.json --fail-on-breaking --fail-on-weakening
npx tupik fuzz ./dist/app.js        # runs tupik-fuzz from @tupik/testing
npx tupik routes src/app.ts --format json
npx tupik request src/app.ts POST /users --header "x-user: u1" --body '{"email":"a@b.c"}'
```

`tupik routes` lists every route with its access rule, auth level, sensitive data and tags (`--format text|json`).
`tupik request` calls `app.fetch` in the same process, with no server and no port, and prints
`{ status, headers, body }` as JSON (exit `0` for any answer; `--header` repeats; `--body` takes JSON or `@file.json`).
Both are made for coding agents: they read the app as it is without starting it.
The module can be written `src/app.ts` or `./src/app.ts`: a path that exists is loaded as a file, anything else as a package.
A `.ts` module needs a Node.js that strips types by itself (22.18 or later); on an older one, point the command at the
built `.js` file.

`tupik audit` reports public routes, routes that receive or return `pii`/`health` (an error when the route is
public), personal data in the query string (`sensitive-data-in-query`, error), public state-changing routes
(`public-write`, warning), writes without a `'rate-limited'` middleware, `:id` routes without `owner` or a policy,
`idempotency()` without a `principal` (`idempotency-without-principal`, warning; a note on a public route), responses
the core sends as is because their schema has no field list (`response-not-shaped`, warning; a note for a route with no
response schema) and, with `--baseline`, contract changes (breaking = error) and
protections weaker than the baseline (`security-weakened`, warning; `--fail-on-weakening` makes them fail the run). Formats `text`, `json`, `sarif`; `--fail-on error|warning|note|none`;
`--disable rule,...`. An option a command does not take (a typo such as `--fail-on-braking`) is a usage error (exit `2`), never ignored.

`tupik scan` runs one security gate over an app in one command: route audit (plus contract baseline with `--baseline`),
`tupik-lint` with the `security` preset (or `recommended`/`strict` with `--preset`; lint target defaults to `.` and
takes `--target <path>` and `--lint-config <file>`) and, with `--data-map-config <file>`, the strict data map check.
It prints `text`, `json` (versioned report with normalized `findings` and per-tool sections) or a combined `sarif`
log with a run per tool; `--fail-on error|warning|note|none` (default `error`) controls the exit code; `--out <file>`
writes the report. Exit codes: `0` clean/pass, `1` findings at `--fail-on`, `2` usage, `3` error (including a missing
or failed linter).

`tupik data-map` lists per route the classified fields it receives and returns, merged with
purpose and legal basis from `--config` (`{ "defaults": {...}, "routes": { "POST /users": { "purpose", "legalBasis",
"retention", "notes" } } }`); `--strict` fails while a route lacks them. A config key that matches no route (a typo) is listed under "Config entries
without a route" in the report and in the JSON (`unmatchedConfig`).

To accept one finding on purpose, tag the route with `acceptAudit(rule, reason)`. The reason is mandatory (an empty one
throws, and a hand-written acceptance tag without a reason is ignored with a message saying so). The finding stays in
the report as a `note` with `accepted`, the text report prints `accepted: <reason>` under it, and SARIF marks it as
suppressed in source:

```ts
import { createModule } from '@tupik/core';
import { acceptAudit } from '@tupik/openapi';
import * as s from '@tupik/schema/builders';

const SignUp = s.object({ email: s.string().pii(), password: s.string().secret() });

createModule('/auth').post('/sign-up', {
  access: 'public',
  schema: { body: SignUp },
  tags: [acceptAudit('public-sensitive-data', 'sign-up receives the e-mail before there is a user')],
  handler: () => ({ ok: true }),
});
```

Prefer a scope for `pii` and `health` findings. `acceptAudit(rule, reason, { classes, fields })` covers only the listed
data classes and field paths, as the report names them (`body.email`, `query.page`, `response.200.profile.diagnosis`).
A field is covered when it matches every dimension you list. When the route later gains a field outside the scope, the
finding reopens at its original severity and names the field the acceptance does not cover:

```ts
tags: [acceptAudit('public-sensitive-data', 'sign-up receives the e-mail before there is a user', { classes: ['pii'], fields: ['body.email'] })]
```

Without a scope the acceptance covers the whole finding, including fields added later. It stays a note, so a `health`
field added next year does not fail the audit. The scope is written into the route tag as
`audit-accept:<rule>;classes:<...>;fields:<...>=<reason>`; a hand-written tag with a malformed scope is ignored, and the
finding says so. Scopes apply to `public-sensitive-data`, `sensitive-data` and `sensitive-data-in-query`; other rules
take no scope (`acceptAudit` throws). The JSON report has `acceptedScope`, the text report prints it after `accepted:`,
and SARIF puts it in the suppression justification.

`tupik-contract snapshot|check` stays as a standalone bin. Snapshots (version 2) record routes, methods, declared
statuses, request schema presence, the access kind, auth level, data classes and declared error codes. When a schema exposes a JSON Schema
they also record, per slot (`body`, `query`, `params`, `headers`, `response.<status>`), the property paths, the required
paths, the JSON types and the enum values, nested objects, array items and local `$ref`s included. The diff classifies each direction:

| Change | Request slot | Response slot |
| --- | --- | --- |
| required field added | breaking | compatible |
| required field removed | compatible | warning |
| field removed | compatible | breaking |
| field added | compatible | compatible |
| type no longer accepted / possible (`string` to `integer`, `number` to `integer`) | breaking | breaking when another type takes its place, else compatible |
| type added (a field that can now be `null`) | compatible | warning |
| enum value removed | breaking | compatible |
| enum value added | compatible | warning |
| enum constraint added / removed | breaking / compatible | compatible / warning |

The error codes of a route (`errors: [catalog.EMAIL_TAKEN]`) are compared by code: one that is gone, or that answers
another status, is breaking, because clients branch on `code`; a new one is a warning. A changed title is not a change.
The 401, 403 and 404 that come from `access` are not listed: a change there shows up as `access-changed`.

#### Weaker protections

Breaking or not is a question about clients, and opening a route breaks no client: `owner` to `'public'` is a warning
and a removed data class is compatible. The same comparison is therefore read a second time, for security. `check`
prints a `WEAKENED` line for each protection the baseline had and the app lost, and `--fail-on-weakening` turns them
into exit `1`. With `--format json` it prints one object, `{ version, status, changes, weakenings }`, for a script to read:

```
WARNING access-changed GET /notes/:id (owner/required -> public/none)
WEAKENED access-weakened GET /notes/:id (owner/required -> public/none)
```

| Kind | Reported when |
| --- | --- |
| `access-weakened` | the rule goes down (`owner` > `policy` > `authenticated` > `public`), or a principal is no longer required |
| `classification-weakened` | a field that is still in the schema loses its class or gets a lower one (`secret` > `health` > `pii` > none) |
| `validation-removed` | `body`, `query`, `params` or `headers` had a schema and has none |
| `response-schema-removed` | the route declared a success response and declares none |
| `response-unshaped` | the undeclared fields of a status were cut and are now sent |
| `rate-limit-removed` | the route had a middleware tagged `'rate-limited'` and has none |

- **Not reported:** a removed route, a removed field (its class goes with it), a new route, a stricter rule. A route
  whose path parameter was only renamed is still compared.
- **Default:** without the flag nothing changes in the exit code, and `--fail-on-breaking` keeps its meaning.
  `tupik audit` and `tupik scan` take the flag too, together with `--baseline`.
- **An intended change** is accepted by writing the baseline again (`tupik contract snapshot`) in the same pull request:
  the diff of that file is what the reviewer approves. `owner` to a policy is reported because the policy is opaque.
- **Old baselines** need no migration. Access and data classes are compared if the baseline has them; the rate limit and
  shaping facts start to count once it is written again. The snapshot stays at version 2.
- **Limits:** the check sees what a route declares, not what its functions do: an `owner` that returns the wrong id, a
  list without its filter, a looser limit inside a schema (`max`) and a field renamed without its class are not
  reported. A schema that hides its fields cannot show that a field was removed, so the line says that it may be that.

`detectWeakenings(previous, current)` and `formatWeakenings` give the same list in code.

Version 1 baselines are still read. A fact that a baseline does not record is not compared, so an upgrade does not
report changes that only the new snapshot knows about; regenerate the baseline (`tupik-contract snapshot`) to start
comparing them. With a `security` resolver, a route that states no security records `[]`, and a route that
inherits the document-level security records `(inherited)`, so the two are never confused in a diff. Baselines taken
before this change show one `security-changed` for each inherited route; regenerate them once. Exit codes: `0` ok, `1` breaking changes (with `--fail-on-breaking`) or
weaker protections (with `--fail-on-weakening`), `2` usage, `3` error.

### Data subject requests

```ts
import { defineSubjectRequests } from '@tupik/openapi';

app.register(defineSubjectRequests({
  export: (subjectId) => db.exportUser(subjectId),   // GET /privacy/export
  erase: (subjectId) => db.eraseUser(subjectId),     // DELETE /privacy/data (202)
}));
```

Both routes require a principal (`access` defaults to `'authenticated'`; `'public'` throws), the subject is the
principal id (or `subjectId: (ctx) => ...`), and `tupik data-map` lists them.

## Key API

| Export | Purpose |
| --- | --- |
| `generateOpenApiDocument(app, { info?, openapiVersion?, eventStream?, schemaConverter?, securitySchemes?, securityScheme? })` | OpenAPI 3.1 or 3.2 document from routes and their metadata |
| `snapshotContract(app)` / `diffContracts(a, b)` / `hasBreakingChanges` / `formatContractChanges` | Contract diffing |
| `detectWeakenings(a, b)` / `formatWeakenings` / `hasWeakenings(report)` | Protections the first snapshot had and the second lost |
| `auditApp(app, options)` / `formatAuditText` / `auditToSarif` / `shouldFail` | Security audit |
| `buildScanReport` / `formatScanText` / `scanToSarif` / `parseLintResult` | Unified scan report over audit, lint and data map |
| `acceptAudit(rule, reason, scope?)` | Route tag that accepts one audit finding, with the reason shown in every report format; `scope` (`classes`, `fields`) limits it for `pii`/`health` findings |
| `buildDataMap(app, config)` / `formatDataMapMarkdown` / `parseDataMapConfig` | Personal data map |
| `defineSubjectRequests({ export, erase })` | Export/erase routes for data subject requests |
| `@tupik/openapi/cli`: `runTupikCli(argv)`, `runContractCli(argv)` | Programmatic CLIs |

## License

MIT
