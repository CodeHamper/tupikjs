import type { Problem } from './catalog.js';
import { caseInsensitiveHeaders } from './context.js';
import { isThenable } from './internal.js';
import type { RouteSchema, StandardSchemaV1, TupikContext } from './types.js';

export interface ValidationIssue {
  pointer: string;
  message: string;
}

const FIELDS = ['body', 'query', 'params', 'headers'] as const;
type Field = (typeof FIELDS)[number];
type IssuePath = readonly (PropertyKey | { readonly key: PropertyKey })[] | undefined;

function toPointer(field: Field, path: IssuePath): string {
  let pointer = '/' + field;
  for (const segment of path ?? []) {
    const key =
      typeof segment === 'object' && segment !== null && 'key' in segment ? segment.key : segment;
    pointer += '/' + String(key).replace(/~/g, '~0').replace(/\//g, '~1');
  }

  return pointer;
}

type FieldResult = StandardSchemaV1.Result<unknown>;

/**
 * Validates only the fields that have a schema, reading them from `ctx` (so a
 * lazy `ctx.query`/`ctx.headers` without a schema is never parsed), and writes
 * the narrowed values back on success (for `headers` and `query`, merged over
 * the raw record, so undeclared keys stay readable). When every validator answers
 * synchronously (typia, TypeBox `Compile`, Ajv standalone, most Zod/Valibot
 * schemas) the result is returned as is, with no `await`; a single async
 * validator makes it a promise.
 */
export function validateRouteInput<TDeps extends Record<string, unknown>>(
  schema: RouteSchema,
  ctx: TupikContext<TDeps, Record<string, unknown>>,
): ValidationIssue[] | undefined | Promise<ValidationIssue[] | undefined> {
  const outcomes: (FieldResult | PromiseLike<FieldResult>)[] = [];
  const fields: Field[] = [];
  let pending = false;
  for (const field of FIELDS) {
    const fieldSchema = schema[field];
    if (fieldSchema === undefined) continue;
    fields.push(field);
    // Requests carry lowercase header names; the schema may declare `X-Api-Key`.
    const value = field === 'headers' ? caseInsensitiveHeaders(ctx.headers) : ctx[field];
    // A throwing validator is a server fault, not a client one: it propagates
    // to `onError` and a generic 500 (its message never reaches the client).
    const result = fieldSchema['~standard'].validate(value);
    pending ||= isThenable(result);
    outcomes.push(result);
  }

  const settle = (results: readonly FieldResult[]): ValidationIssue[] | undefined => {
    const issues: ValidationIssue[] = [];
    results.forEach(({ issues: found }, index) => {
      if (found === undefined) return;
      // Per the spec any `issues` array is a failure, an empty one too (never the raw value).
      for (const { path, message } of found.length === 0 ? [{ path: undefined, message: 'Invalid value' }] : found) {
        issues.push({ pointer: toPointer(fields[index] as Field, path), message });
      }
    });
    if (issues.length > 0) return issues;
    results.forEach((result, index) => {
      const field = fields[index] as Field;
      const { value } = result as StandardSchemaV1.Success<unknown>;
      // Validators usually strip undeclared keys, but middleware and hooks running after validation still
      // read `ctx.headers`/`ctx.query` (an auth middleware reading `authorization`): merge over the raw record.
      ctx[field] = field === 'headers' || field === 'query' ? { ...(ctx[field] as object), ...(value as object) } : value;
    });
    return undefined;
  };
  // Without a pending validator every outcome is already settled.
  return pending ? Promise.all(outcomes).then(settle) : settle(outcomes as FieldResult[]);
}

/** RFC 9457 body of a request that does not match the schemas of its route. */
export function validationProblem(issues: readonly ValidationIssue[]): Problem & { readonly errors: readonly ValidationIssue[] } {
  return {
    type: 'https://tupik.org/problems/validation-error',
    title: 'Validation failed',
    status: 400,
    code: 'VALIDATION_ERROR',
    detail: 'The request contains ' + issues.length + ' validation issue(s).',
    errors: issues,
  };
}

