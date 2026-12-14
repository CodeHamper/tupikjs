# @tupik/openapi

OpenAPI 3.1 generator for **Tupik** apps, built from the route metadata (`access`, data classes, error catalog),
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
  `auth: 'optional'` (`securityScheme`, or the only entry of `securitySchemes`; `routeSecurity` still overrides).
- `x-access` with the access kind (`public`, `authenticated`, `policy`, `owner`).
- `x-data-class` on every field classified with `classify` (`pii`, `health`, `secret`), also when the response is a
  derived schema (`s.array(User)`, a spread of `User.entries`, nesting; `z.array(User)` and `User.pick(...)` with Zod):
  the class lives on the field schema.
  A `secret` field loses its `default`, `examples` and `example` values, so a sample secret never reaches the document.
- `application/problem+json` responses for the route's `errors` and its access denials (401/403/404), with a
  `code` enum per status.

### CLI

```bash
# <module> must export the app as `default` or `app`
npx tupik audit ./dist/app.js --format sarif --out audit.sarif --fail-on error
npx tupik data-map ./dist/app.js --config privacy.json --out docs/data-map.md
npx tupik contract check ./dist/app.js --baseline contract.json --fail-on-breaking
npx tupik fuzz ./dist/app.js        # runs tupik-fuzz from @tupik/testing
npx tupik routes src/app.ts --format json
npx tupik request src/app.ts POST /users --header "x-user: u1" --body '{"email":"a@b.c"}'
```

`tupik routes` lists every route with its access rule, auth level, sensitive data and tags (`--format text|json`).
`tupik request` calls `app.fetch` in the same process, with no server and no port, and prints
`{ status, headers, body }` as JSON (exit `0` for any answer; `--header` repeats; `--body` takes JSON or `@file.json`).
Both are made for coding agents: they read the app as it is without starting it.
The module can be written `src/app.ts` or `./src/app.ts`: a path that exists is loaded as a file, anything else as a package.

`tupik audit` reports public routes, routes that receive or return `pii`/`health` (an error when the route is
public), writes without a `'rate-limited'` middleware, `:id` routes without `owner` or a policy and, with
`--baseline`, contract changes (breaking = error). Formats `text`, `json`, `sarif`; `--fail-on error|warning|note|none`;
`--disable rule,...`. An option a command does not take (a typo such as `--fail-on-braking`) is a usage error (exit `2`), never ignored. `tupik data-map` lists per route the classified fields it receives and returns, merged with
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

`tupik-contract snapshot|check` stays as a standalone bin. Snapshots record routes, methods, declared statuses,
request schema presence, the access kind, auth level and data classes, and required body fields when the body schema
exposes a JSON Schema. With a `security` resolver, a route that states no security records `[]`, and a route that
inherits the document-level security records `(inherited)`, so the two are never confused in a diff. Baselines taken
before this change show one `security-changed` for each inherited route; regenerate them once. Exit codes: `0` ok, `1` findings/breaking changes, `2` usage, `3` error.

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
| `generateOpenApiDocument(app, { info?, schemaConverter?, securitySchemes?, securityScheme? })` | OpenAPI 3.1 document from routes and their metadata |
| `snapshotContract(app)` / `diffContracts(a, b)` / `hasBreakingChanges` / `formatContractChanges` | Contract diffing |
| `auditApp(app, options)` / `formatAuditText` / `auditToSarif` / `shouldFail` | Security audit |
| `acceptAudit(rule, reason)` | Route tag that accepts one audit finding, with the reason shown in every report format |
| `buildDataMap(app, config)` / `formatDataMapMarkdown` / `parseDataMapConfig` | Personal data map |
| `defineSubjectRequests({ export, erase })` | Export/erase routes for data subject requests |
| `@tupik/openapi/cli`: `runTupikCli(argv)`, `runContractCli(argv)` | Programmatic CLIs |

## License

MIT
