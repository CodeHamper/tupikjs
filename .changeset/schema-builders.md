---
"@tupik/schema": minor
---

Schema builders, opt-in at `@tupik/schema/builders`: a project can declare its schemas with no validator library.
The main module is unchanged and still bundles no validator.

- Constructors: `object`, `string`, `number`, `boolean`, `enum`, `literal`, `array`, `record` and `union`.
  Constraints are an options object: `min`, `max`, `pattern` and `format: 'email' | 'url' | 'date' | 'date-time'`
  on strings; `min`, `max`, `int` and `coerce` on numbers; `coerce` on booleans (form values, a missing field is
  `false`); `min` and `max` on arrays.
- Modifiers: `.optional()`, `.nullable()`, `.default(value)`, `.secret()` and `.pii()` (the data classes of
  `classify`), and `check: (value) => string | undefined` as an option or as `.check(fn)`.
- `Infer<typeof schema>` gives the output type.
- Every node is a synchronous Standard Schema v1 (vendor `tupik`) that exposes its JSON Schema
  (`~standard.jsonSchema`) and its structure, so response stripping, `classify(schema, { email: 'pii' })` and
  `@tupik/openapi` need no converter.
- A field may be any synchronous Standard Schema, so a Zod schema with a transform can live inside an `object`.
  There is no `.extend()`: spread `schema.entries`.
- Not included, on purpose: `transform`, `pipe`, asynchronous `refine`, `discriminatedUnion`, `lazy`, `tuple`,
  `intersection`, `brand` and message translation.

`create-tupik`: the four Pages themes (`--template pages`) declare frontmatter, props and form inputs with the
builders. A generated site depends on `@tupik/schema` and no longer on `zod`. The API templates did not change.
