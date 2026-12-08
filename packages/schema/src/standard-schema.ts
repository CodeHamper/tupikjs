import type { StandardSchemaV1 } from '@tupik/core';

export type { StandardSchemaV1 };

/** A validation problem normalized to a JSON Pointer. */
export interface SchemaIssue {
  readonly pointer: string;
  readonly message: string;
}

export interface ValidationSuccess<T> {
  readonly success: true;
  readonly value: T;
}

export interface ValidationFailure {
  readonly success: false;
  readonly issues: readonly SchemaIssue[];
}

export type ValidationResult<T> = ValidationSuccess<T> | ValidationFailure;

export interface ValidateOptions {
  /** JSON Pointer prefix applied to every issue path, for example '/body'. */
  readonly pointer?: string;
}

/**
 * Structural check for the Standard Schema v1 contract. It intentionally does
 * not inspect vendor-specific properties, so Zod, Valibot and ArkType all pass.
 */
export function isStandardSchema(value: unknown): value is StandardSchemaV1 {
  if (typeof value !== 'object' || value === null) return false;

  const standard = (value as { readonly '~standard'?: unknown })['~standard'];
  if (typeof standard !== 'object' || standard === null) return false;

  const candidate = standard as { readonly version?: unknown; readonly validate?: unknown };
  return candidate.version === 1 && typeof candidate.validate === 'function';
}

/**
 * Runs a Standard Schema validator, normalizing synchronous and asynchronous
 * results into a single discriminated union with JSON Pointer issue paths.
 * Any result with `issues` defined is a failure (per the spec), even an empty
 * list: it then yields one generic issue at the base pointer.
 */
export async function validateSchema<TOutput>(
  schema: StandardSchemaV1<unknown, TOutput>,
  value: unknown,
  options?: ValidateOptions,
): Promise<ValidationResult<TOutput>> {
  const result = await schema['~standard'].validate(value);

  if (result.issues === undefined) {
    return { success: true, value: result.value };
  }

  const base = normalizePointer(options?.pointer);
  const issues = Array.isArray(result.issues) ? result.issues : [];
  if (issues.length === 0) {
    return { success: false, issues: [{ pointer: base, message: 'is invalid' }] };
  }
  return {
    success: false,
    issues: issues.map((issue) => ({
      pointer: appendPath(base, issue.path),
      message: issue.message,
    })),
  };
}

function appendPath(
  base: string,
  path: readonly (PropertyKey | { readonly key: PropertyKey })[] | undefined,
): string {
  if (path === undefined || path.length === 0) return base;

  let pointer = base;
  for (const segment of path) {
    const key = typeof segment === 'object' && segment !== null ? segment.key : segment;
    pointer += '/' + escapeToken(String(key));
  }
  return pointer;
}

function escapeToken(token: string): string {
  return token.replace(/~/g, '~0').replace(/\//g, '~1');
}

function normalizePointer(pointer: string | undefined): string {
  if (pointer === undefined || pointer === '' || pointer === '/') return '';
  const withLeading = pointer.startsWith('/') ? pointer : '/' + pointer;
  return withLeading.endsWith('/') ? withLeading.slice(0, -1) : withLeading;
}
