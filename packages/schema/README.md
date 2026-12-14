# @tupik/schema

[Standard Schema v1](https://standardschema.dev) integration for **Tupik**: validate route input with any
compliant library (Zod, Valibot, ArkType and others), turn failures into RFC 9457 `application/problem+json`
responses, and compile fast JSON serializers. The main module bundles no validator; the `@tupik/schema/builders`
subpath is an opt-in, small set of schema builders for projects that do not want a validator library.

Documentation: [tupik.org/docs/schema](https://tupik.org/docs/schema/)

## Install

```bash
npm install @tupik/schema @tupik/core
```

## Usage

```ts
import { isStandardSchema, validateSchema } from '@tupik/schema';
import type { StandardSchemaV1 } from '@tupik/schema';

// Any Standard Schema v1 object works; a hand-written one keeps the example dependency-free.
const positive: StandardSchemaV1<unknown, number> = {
  '~standard': {
    version: 1,
    vendor: 'example',
    validate: (value: unknown) =>
      typeof value === 'number' && value > 0 ? { value } : { issues: [{ message: 'must be a positive number' }] },
  },
};

console.log(isStandardSchema(positive)); // true
console.log(await validateSchema(positive, 3)); // { success: true, value: 3 }
console.log(await validateSchema(positive, -1, { pointer: '/body' }));
// { success: false, issues: [{ pointer: '/body', message: 'must be a positive number' }] }
```

## Key API

| Export | Purpose |
| --- | --- |
| `isStandardSchema(value)` | Structural Standard Schema v1 check |
| `validateSchema(schema, value, { pointer? })` | Sync/async result normalized to `{ success, value \| issues }` with JSON Pointer paths |
| `validateRoute` / `parseRoute` | Validate `body`/`query`/`params`/`headers` of a route at once |
| `ValidationError`, `toProblemDetails`, `problemResponse` | RFC 9457 problem details (`VALIDATION_PROBLEM_TYPE`) |
| `compileSerializer(shape)` | Precompiled JSON serializer for a known shape |
| `fromAjv(validate)` / `fromTypeBox(compiled)` / `fromTypia(validate)` | Precompiled validators as synchronous Standard Schema (no `await` in the engine) |

Notes:

- A validator result with `issues` set is a failure even when the list is empty; it is reported as one `is invalid` issue.
- `fromAjv` only accepts synchronous Ajv validators: one compiled from an `$async` schema throws instead of accepting every input.
- The problem `status` must be 400 to 599; any other value becomes 400.
- `compileSerializer` reads only own enumerable properties. A value with `toJSON`, or one that does not match its shape, is passed to `JSON.stringify`, so no data is dropped.

## Builders (opt-in)

`@tupik/schema/builders` is a closed set of builders: `object`, `string`, `number`, `boolean`, `enum`, `literal`,
`array`, `record` and `union`. Nothing is loaded unless you import the subpath.

```ts
import * as s from '@tupik/schema/builders';

export const Post = s.object({
  title: s.string({ min: 1 }),
  date: s.string({ format: 'date' }), // stays a string
  tags: s.array(s.string()).default([]),
  status: s.enum(['draft', 'published']),
  order: s.number({ int: true, min: 0 }).optional(),
  editorNotes: s.string().optional().secret(),
});
export type Post = s.Infer<typeof Post>;

const SignIn = s.object({
  email: s.string({ format: 'email' }).pii(),
  password: s.string({ min: 8 }).secret(),
  remember: s.boolean({ coerce: true }), // 'on', or a missing field, from a form
});
```

| Piece | What it does |
| --- | --- |
| Constraints (options object) | `min`, `max`, `pattern`, `format: 'email' \| 'url' \| 'date' \| 'date-time'` on strings; `min`, `max`, `int`, `coerce` on numbers; `coerce` on booleans; `min`, `max` on arrays |
| `.optional()` / `.nullable()` / `.default(value)` | Accept `undefined`, accept `null`, replace `undefined` |
| `.secret()` / `.pii()` | Mark the field with a data class, as `classify` from `@tupik/core` does |
| `check: (value) => string \| undefined` | Escape hatch, as an option or as `.check(fn)`: return a message to refuse the value |
| `Infer<typeof schema>` | The output type |

Every node is a synchronous Standard Schema v1 (vendor `tupik`) that exposes its JSON Schema
(`~standard.jsonSchema`) and its structure, so response stripping, `classify(schema, { email: 'pii' })` and
`@tupik/openapi` need no converter.

- An object is closed: undeclared keys are dropped from the output.
- `.optional()` accepts `undefined` only; a YAML `key:` with no value is `null`, which needs `.nullable()`.
- `.default(value)` replaces `undefined` only: an empty string from a form stays `''`.
- `format: 'url'` accepts `http:` and `https:` URLs.
- There is no `.extend()`: spread the entries, `s.object({ ...Summary.entries, html: s.string() })`.
- A field may be any synchronous Standard Schema, so a Zod schema with a transform can live inside an `s.object`
  and a project can move one file at a time. A field that validates asynchronously throws.
- Validation stops collecting after 100 issues.

Not included, on purpose: `transform`, `pipe`, asynchronous `refine`, `discriminatedUnion`, `lazy`, `tuple`,
`intersection`, `brand` and message translation. Use a validator library for a field that needs one of these.
The bundle has a size budget in CI (`benchmarks/budgets.json`, `schemaBuilders.maxGzipBytes`).

## License

MIT
