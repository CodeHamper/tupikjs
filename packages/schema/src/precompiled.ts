import type { StandardSchemaV1 } from '@tupik/core';

/**
 * Thin adapters that expose ahead-of-time compiled validators (Ajv standalone,
 * TypeBox `TypeCompiler.Compile`, typia `createValidate`) as Standard Schema v1.
 * They are duck-typed (no dependency on those libraries) and answer
 * synchronously, so the engine validates without an `await`.
 */

type Issue = StandardSchemaV1.Issue;

function standard<T>(vendor: string, validate: (value: unknown) => StandardSchemaV1.Result<T>): StandardSchemaV1<unknown, T> {
  return { '~standard': { version: 1, vendor, validate } };
}

/** Failure result; a validator that reports no detail still yields one issue. */
function failure(issues: Issue[]): StandardSchemaV1.Failure {
  return { issues: issues.length > 0 ? issues : [{ message: 'is invalid' }] };
}

/** `/a/b~1c` (JSON Pointer) → `['a', 'b/c']`. */
function pointerPath(pointer: string): string[] {
  if (pointer === '' || pointer === '/') return [];
  return pointer
    .slice(1)
    .split('/')
    .map((token) => token.replace(/~1/g, '/').replace(/~0/g, '~'));
}

/** Matches one typia path step: `.key`, `[0]` or `["key"]`. */
const TYPIA_STEP = /\.([^.[]+)|\[(\d+)\]|\[("(?:[^"\\]|\\.)*")\]/g;

/** `$input.items[0]["odd key"]` → `['items', 0, 'odd key']`. */
function typiaPath(path: string): PropertyKey[] {
  const steps: PropertyKey[] = [];
  for (const match of path.replace(/^\$input/, '').matchAll(TYPIA_STEP)) {
    const [, key, index, quoted] = match;
    if (key !== undefined) steps.push(key);
    else if (index !== undefined) steps.push(Number(index));
    else if (quoted !== undefined) steps.push(JSON.parse(quoted) as string);
  }
  return steps;
}

/** Ajv `ValidateFunction` (compiled or standalone): boolean result, errors left on the function. */
export type AjvValidateLike<T> = ((data: unknown) => data is T) & {
  errors?: readonly { readonly instancePath: string; readonly message?: string }[] | null;
};

/**
 * Only synchronous Ajv validators are supported: one compiled from a `$async`
 * schema returns a Promise, which throws here instead of accepting every input.
 */
export function fromAjv<T>(validate: AjvValidateLike<T>): StandardSchemaV1<unknown, T> {
  return standard('ajv', (value) => {
    const valid: unknown = validate(value);
    if (valid === true) return { value: value as T };
    if (typeof (valid as { then?: unknown } | null)?.then === 'function') {
      throw new TypeError('fromAjv: async Ajv validators ($async schemas) are not supported');
    }
    return failure((validate.errors ?? []).map((error) => ({ message: error.message ?? 'is invalid', path: pointerPath(error.instancePath) })));
  });
}

/** TypeBox `TypeCompiler.Compile(schema)` (or any `Check` + `Errors` pair with JSON Pointer paths). */
export interface TypeBoxCheckLike<T> {
  Check(value: unknown): value is T;
  Errors(value: unknown): Iterable<{ readonly path: string; readonly message: string }>;
}

export function fromTypeBox<T>(compiled: TypeBoxCheckLike<T>): StandardSchemaV1<unknown, T> {
  return standard('typebox', (value) => {
    if (compiled.Check(value)) return { value };
    return failure([...compiled.Errors(value)].map((error) => ({ message: error.message, path: pointerPath(error.path) })));
  });
}

/** `typia.createValidate<T>()`. */
export type TypiaValidateLike<T> = (input: unknown) =>
  | { readonly success: true; readonly data: T }
  | { readonly success: false; readonly errors: readonly { readonly path: string; readonly expected: string }[] };

export function fromTypia<T>(validate: TypiaValidateLike<T>): StandardSchemaV1<unknown, T> {
  return standard('typia', (value) => {
    const result = validate(value);
    if (result.success) return { value: result.data };
    return failure(result.errors.map((error) => ({ message: 'expected ' + error.expected, path: typiaPath(error.path) })));
  });
}
