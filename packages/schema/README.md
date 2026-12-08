# @tupik/schema

[Standard Schema v1](https://standardschema.dev) integration for **Tupik**: validate route input with any
compliant library (Zod, Valibot, ArkType and others), turn failures into RFC 9457 `application/problem+json`
responses, and compile fast JSON serializers. No validator is bundled.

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

## License

MIT
