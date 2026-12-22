import { caseInsensitiveHeaders } from '@tupik/core';
import type { RouteSchema } from '@tupik/core';
import { validateSchema } from './standard-schema.js';
import type { SchemaIssue, ValidationResult } from './standard-schema.js';

export interface RouteInput {
  readonly body?: unknown;
  readonly query?: unknown;
  readonly params?: unknown;
  readonly headers?: unknown;
}

export interface ValidatedRouteInput {
  readonly body: unknown;
  readonly query: unknown;
  readonly params: unknown;
  readonly headers: unknown;
}

/** RFC 9457 Problem Details document with validation issues as an extension. */
export interface ProblemDetails {
  readonly type: string;
  readonly title: string;
  readonly status: number;
  /** Always `'VALIDATION_ERROR'`, as in the core's own validation response. */
  readonly code?: string;
  readonly detail?: string;
  readonly instance?: string;
  readonly errors?: readonly SchemaIssue[];
}

export interface ProblemOptions {
  readonly type?: string;
  readonly title?: string;
  /** HTTP status, 400 to 599; any other value (or none) becomes 400. */
  readonly status?: number;
  readonly detail?: string;
  readonly instance?: string;
}

export const VALIDATION_PROBLEM_TYPE = 'https://tupik.org/problems/validation-error';

const FIELDS = ['body', 'query', 'params', 'headers'] as const;
type Field = (typeof FIELDS)[number];

/**
 * Validates every input declared by a route schema. All fields are validated
 * (not short-circuited) so a single response can report every invalid field.
 * Header keys missing from `input.headers` are looked up lowercased.
 */
export async function validateRoute(
  schema: RouteSchema | undefined,
  input: RouteInput,
): Promise<ValidationResult<ValidatedRouteInput>> {
  const values: Record<Field, unknown> = {
    body: input.body,
    query: input.query,
    params: input.params,
    headers: input.headers,
  };

  if (schema === undefined) {
    return { success: true, value: values };
  }

  const results = await Promise.all(
    FIELDS.map((field) => {
      const fieldSchema = schema[field];
      if (fieldSchema === undefined) return undefined;
      // Header names arrive lowercase; the schema may declare `X-Api-Key`.
      const value = field === 'headers' ? caseInsensitiveHeaders(values.headers) : values[field];
      return validateSchema(fieldSchema, value, { pointer: '/' + field });
    }),
  );

  const issues: SchemaIssue[] = [];
  let failed = false;
  for (let index = 0; index < FIELDS.length; index += 1) {
    const field = FIELDS[index];
    const result = results[index];
    if (field === undefined || result === undefined) continue;

    if (result.success) {
      values[field] = result.value;
    } else {
      failed = true;
      issues.push(...result.issues);
    }
  }

  if (failed) {
    return { success: false, issues };
  }
  return { success: true, value: values };
}

/** Validates a route input and throws a {@link ValidationError} on failure. */
export async function parseRoute(
  schema: RouteSchema | undefined,
  input: RouteInput,
): Promise<ValidatedRouteInput> {
  const result = await validateRoute(schema, input);
  if (!result.success) {
    throw new ValidationError(result.issues);
  }
  return result.value;
}

export class ValidationError extends Error {
  readonly issues: readonly SchemaIssue[];
  readonly problem: ProblemDetails;

  constructor(issues: readonly SchemaIssue[], options?: ProblemOptions) {
    const plural = issues.length === 1 ? '' : 's';
    super('Validation failed with ' + issues.length + ' issue' + plural + '.');
    this.name = 'ValidationError';
    this.issues = issues;
    this.problem = toProblemDetails(issues, options);
  }
}

export function isValidationError(value: unknown): value is ValidationError {
  return value instanceof ValidationError;
}

/** Problem statuses must be client or server errors; anything else falls back to 400. */
function problemStatus(status: number | undefined): number {
  return status !== undefined && Number.isInteger(status) && status >= 400 && status <= 599 ? status : 400;
}

export function toProblemDetails(
  issues: readonly SchemaIssue[],
  options?: ProblemOptions,
): ProblemDetails {
  const count = issues.length;
  const plural = count === 1 ? '' : 's';

  return {
    type: options?.type ?? VALIDATION_PROBLEM_TYPE,
    title: options?.title ?? 'Validation failed',
    status: problemStatus(options?.status),
    code: 'VALIDATION_ERROR',
    detail: options?.detail ?? 'The request contains ' + count + ' validation issue' + plural + '.',
    ...(options?.instance === undefined ? {} : { instance: options.instance }),
    ...(count === 0 ? {} : { errors: issues }),
  };
}

/** Builds an RFC 9457 response with 'application/problem+json'. */
export function problemResponse(
  issues: readonly SchemaIssue[],
  options?: ProblemOptions,
): Response {
  const problem = toProblemDetails(issues, options);
  return new Response(JSON.stringify(problem), {
    status: problem.status,
    headers: { 'content-type': 'application/problem+json; charset=utf-8' },
  });
}
