# Validation, data classes and errors

## Validation

`schema` takes any Standard Schema v1 validator: the builders of `@tupik/schema/builders` (used below), Zod,
Valibot, ArkType, or `fromAjv`/`fromTypeBox`/`fromTypia` from `@tupik/schema` for precompiled validators. The engine validates `body`, `query`, `params` and `headers`
before the handler and answers `400 application/problem+json` with JSON Pointer paths on failure. The handler
reads the typed output: `ctx.body`, `ctx.query`, `ctx.params`, `ctx.headers`.

- Header schemas see lower-case names (`'x-api-key'`).
- Bodies above `createApp({ bodyLimit })` (default 1 MiB) get 413. A route may set its own `bodyLimit`, higher (an import)
  or lower (a login); above 1 MiB, `serve(app, { bodyLimit })` of the Node and uWS drivers has to go up too.
- A validator that throws is a 500 with a generic body, never its message.
- Bound every string and array (`max`): the fuzzer sends 64 KiB strings.

## Data classes

`classify(schema, classes, options?)` records how sensitive each field is. The class is stored on the
field's schema, so every schema built from a classified one keeps it: `s.array(Patient)`, a spread of
`Patient.entries`, `.optional()`, nesting (`s.object({ patient: Patient })`) and unions with the builders;
`z.array(Patient)`, `Patient.extend()`, `.pick()` and `.partial()` in Zod 4, and the same in Valibot. Classify once; do not classify the derived schemas again. Paths use dots and see through arrays
(`'items.label'`).

- One field: `email: s.string({ format: 'email' }).pii()`, or `classify(z.email(), 'pii')` for another library.
- Plain JSON Schema: `'x-data-class': 'pii'` on the property (also behind `$ref`).
- A field schema instance shared by two fields carries its class in both (it fails closed). An opaque schema
  (no walkable fields) keeps the classes on the classified object only: classify what you actually use.

| Class | Meaning | Effect |
| --- | --- | --- |
| `pii` | personal data (name, e-mail, phone, address, document numbers) | **sent** when the response schema declares it; listed by `tupik audit` and `tupik data-map`; error if the route is public; masked in traces; removed by `@tupik/mcp` unless released |
| `health` | health data (LGPD art. 11, GDPR art. 9) | same as `pii`; the fuzzer flags it when served to a non-owner |
| `secret` | hashes, tokens, keys | removed from returned objects and `ctx.json` (with `dev: true`, returning one throws); **not** from a hand-built response |

## Response shaping

`createApp({ response })`:

- `'strip'` (default): fields the response schema does not declare are cut. The engine needs the schema's
  fields: a JSON Schema on the schema, Standard JSON Schema, `createApp({ schemaConverter })`, or
  `classify(schema, classes, { fields: [...] })`. Without any of them nothing is cut (only `secret` fields):
  `dev: true` warns, and `tupik audit` reports `response-not-shaped`.
- `'validate'`: also runs the schema on the response (synchronous schemas only) and sends its output.
- `'off'`: sends what the handler returned (secret fields are still removed).

Shaping covers objects the handler returns and `ctx.json`. `new Response`, `Response.json`, `ctx.text`, `ctx.html`,
`ctx.stream`, a returned string and the `details` of an `HttpError` are sent as they are, `secret` fields included:
build those from named fields (`{ id: row.id }`), never from a row.

```ts compile
import { classify, createApp, createModule } from '@tupik/core';
import * as s from '@tupik/schema/builders';

interface User { id: string }
declare module '@tupik/core' {
  interface TupikRegister { principal: User }
}

const Patient = classify(
  s.object({
    id: s.string(),
    name: s.string(),
    email: s.string(),
    diagnosis: s.string(),
    passwordHash: s.string(),
  }),
  { name: 'pii', email: 'pii', diagnosis: 'health', passwordHash: 'secret' },
);

interface PatientRow { id: string; doctorId: string; name: string; email: string; diagnosis: string; passwordHash: string }
const patients = new Map<string, PatientRow>();

const module = createModule('/patients').get('/:id', {
  access: { owner: (ctx) => patients.get(ctx.params.id)?.doctorId },
  schema: { params: s.object({ id: s.string({ max: 64 }) }), response: { 200: Patient } },
  // doctorId is cut (not declared); passwordHash is removed (secret).
  handler: (ctx) => patients.get(ctx.params.id),
});

export const app = createApp({
  authenticate: (): User | null => null,
  dev: process.env['NODE_ENV'] !== 'production',
}).register(module);
```

Prefer a dedicated response schema without the secret field over relying on the removal: the removal logs a
warning in production and throws in `dev`, so it is a safety net, not the design.

## Error catalog

```ts compile
import { createApp, createModule, defineErrors } from '@tupik/core';
import * as s from '@tupik/schema/builders';

interface User { id: string; verified: boolean }
declare module '@tupik/core' {
  interface TupikRegister { principal: User }
}

// One catalog for the app, imported by every module.
export const Errors = defineErrors({
  EMAIL_NOT_VERIFIED: { status: 403, title: 'Confirm your e-mail first' },
  PLAN_LIMIT_REACHED: { status: 402, title: 'Plan limit reached', type: 'https://example.com/problems/plan-limit' },
});

const projects = createModule('/projects').post('/', {
  access: 'authenticated',
  schema: { body: s.object({ name: s.string({ min: 1, max: 100 }) }) },
  errors: [Errors.EMAIL_NOT_VERIFIED, Errors.PLAN_LIMIT_REACHED],
  handler: (ctx) => {
    if (!ctx.principal.verified) return ctx.fail('EMAIL_NOT_VERIFIED');
    if (ctx.body.name === 'over-limit') return ctx.fail('PLAN_LIMIT_REACHED', 'Upgrade to create more projects');
    return ctx.status(201).json({ name: ctx.body.name });
  },
});

export const app = createApp({ authenticate: (): User | null => null }).register(projects);
```

- Every error body has a `code`. Validation, `access` and `ctx.fail` answer `application/problem+json`; an unknown
  route, 405, 413, 415, invalid JSON, `HttpError` and 500 answer `{ code, message }` unless the app is created with
  `errorFormat: 'problem'`.
- Existing clients expect another shape? `createApp({ onRefusal: (error) => Response.json({ code: error.code, message:
  error.message, details: error.details }, { status: error.status }) })` translates what validation (400) and `access`
  (401, 403, 404) refuse. Do not use `onError` for that: it never receives a refusal.
- `ctx.fail(code, detail?)` only accepts the codes in the route `errors` (type error otherwise) and answers
  RFC 9457 `application/problem+json` with `status`, `title`, `code` and the optional `type` and `detail`.
- The typed client (`@tupik/client`) sees `error.code` as the union of those codes plus the access denials
  (`UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`); OpenAPI lists them per status.
- Unexpected exceptions become a generic 500 and go to `onError` (or `console.error` when there is none).
  Do not catch and rethrow them as custom JSON.
- `detail` is sent to the client: never put internal messages, ids of other users or stack traces in it.
