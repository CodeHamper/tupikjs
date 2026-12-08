import { problemJson } from './catalog.js';
import { caseInsensitiveHeaders } from './context.js';
import { isThenable } from './internal.js';
import type { RouteSchema, StandardSchemaV1, TupikContext } from './types.js';

export interface ValidationIssue {
  pointer: string;
  message: string;
}

interface FieldSuccess {
  ok: true;
  value: unknown;
}

interface FieldFailure {
  ok: false;
  issues: ValidationIssue[];
}

const FIELDS = ['body', 'query', 'params', 'headers'] as const;
type Field = (typeof FIELDS)[number];
type IssuePath = readonly (PropertyKey | { readonly key: PropertyKey })[] | undefined;

function toPointer(field: Field, path: IssuePath): string {
  const base = '/' + field;
  if (path === undefined || path.length === 0) return base;

  let pointer = base;
  for (const segment of path) {
    const key =
      typeof segment === 'object' && segment !== null && 'key' in segment ? segment.key : segment;
    pointer += '/' + String(key).replace(/~/g, '~0').replace(/\//g, '~1');
  }

  return pointer;
}

function fieldResult(field: Field, result: StandardSchemaV1.Result<unknown>): FieldSuccess | FieldFailure {
  if (result.issues === undefined) return { ok: true, value: result.value };
  // Per the spec any `issues` array is a failure, an empty one too (never the raw value).
  const issues = result.issues.length === 0 ? [{ message: 'Invalid value' }] : result.issues;
  return {
    ok: false,
    issues: issues.map((issue) => ({
      pointer: toPointer(field, issue.path),
      message: issue.message,
    })),
  };
}

type Outcome = FieldSuccess | FieldFailure | Promise<FieldSuccess | FieldFailure>;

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
  const outcomes: Outcome[] = [];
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
    if (isThenable(result)) {
      pending = true;
      outcomes.push(Promise.resolve(result).then((settled) => fieldResult(field, settled)));
    } else {
      outcomes.push(fieldResult(field, result));
    }
  }

  const settle = (results: readonly (FieldSuccess | FieldFailure)[]): ValidationIssue[] | undefined => {
    const issues: ValidationIssue[] = [];
    for (const result of results) {
      if (!result.ok) issues.push(...result.issues);
    }
    if (issues.length > 0) return issues;
    results.forEach((result, index) => {
      const field = fields[index];
      if (field === undefined || !result.ok) return;
      // Validators usually strip undeclared keys, but middleware and hooks running after validation still
      // read `ctx.headers`/`ctx.query` (an auth middleware reading `authorization`): merge over the raw record.
      ctx[field] = field === 'headers' || field === 'query' ? { ...(ctx[field] as object), ...(result.value as object) } : result.value;
    });
    return undefined;
  };
  // Without a pending validator every outcome is already settled.
  return pending ? Promise.all(outcomes).then(settle) : settle(outcomes as (FieldSuccess | FieldFailure)[]);
}

export function validationResponse(issues: readonly ValidationIssue[]): Response {
  const body = {
    type: 'https://tupik.dev/problems/validation-error',
    title: 'Validation failed',
    status: 400,
    detail: 'The request contains ' + issues.length + ' validation issue(s).',
    errors: issues,
  };

  return problemJson(body, 400);
}

