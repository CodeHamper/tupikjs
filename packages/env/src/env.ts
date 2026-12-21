import { OWN_VENDOR } from './fields.js';
import type { EnvField, FieldKind } from './fields.js';
import type { StandardSchemaV1 } from './standard-schema.js';

/** Variables accepted by `defineEnv`: the builders of this package or any synchronous Standard Schema. */
export type EnvShape = Record<string, StandardSchemaV1>;

/** Output of one variable (read from `validate`, so schemas without the `types` carrier infer too). */
export type OutputOf<TSchema> = TSchema extends StandardSchemaV1<unknown, infer TOutput> ? TOutput : never;

/** Parsed env: one typed value per key. */
export type EnvValues<TShape extends EnvShape> = { readonly [TKey in keyof TShape]: OutputOf<TShape[TKey]> };

/** Raw source: `process.env`, `Bun.env` or the Workers `env`. */
export type EnvSource = Readonly<Record<string, unknown>>;

export interface EnvIssue {
  /** Variable name, plus the schema path when there is one (`DATABASE.host`). */
  readonly key: string;
  /**
   * Never contains the value. Messages of this package's own builders are kept; a schema from another library gets a
   * generic message, because its message may quote the value it rejected.
   */
  readonly message: string;
}

/** Every problem of the environment at once. */
export class EnvError extends Error {
  readonly issues: readonly EnvIssue[];

  constructor(issues: readonly EnvIssue[]) {
    const count = issues.length === 1 ? '1 problem' : `${issues.length} problems`;
    super(`Invalid environment (${count}):\n` + issues.map((issue) => `  - ${issue.key}: ${issue.message}`).join('\n'));
    this.name = 'EnvError';
    this.issues = issues;
  }
}

export type EnvResult<TShape extends EnvShape> = { readonly ok: true; readonly env: EnvValues<TShape> } | { readonly ok: false; readonly error: EnvError };

export interface EnvDefinition<TShape extends EnvShape> {
  readonly shape: TShape;
  /** Validates `source` (default: `process.env`, `Bun.env` or `Deno.env`); throws `EnvError` listing every problem. */
  parse(source?: EnvSource): EnvValues<TShape>;
  /** Same as `parse`, returning the error instead of throwing. */
  safeParse(source?: EnvSource): EnvResult<TShape>;
}

/** Output type of a definition: `type Env = InferEnv<typeof env>`. */
export type InferEnv<TDefinition> = TDefinition extends EnvDefinition<infer TShape> ? EnvValues<TShape> : never;

/** What `JSON.stringify`/`console.log` show per field kind; `undefined` shows the value. */
const SHOWN_AS: Readonly<Record<FieldKind, string | undefined>> = { var: undefined, secret: '[redacted]', binding: '[binding]' };
/** Custom inspection hooks of Node/Bun/Workers and Deno. */
const INSPECT_HOOKS: readonly symbol[] = [Symbol.for('nodejs.util.inspect.custom'), Symbol.for('Deno.customInspect')];

function kindOf(schema: StandardSchemaV1): FieldKind {
  const kind = (schema as Partial<EnvField<unknown>>).kind;
  return kind === 'secret' || kind === 'binding' ? kind : 'var';
}

function runtimeSource(): EnvSource {
  const runtime = globalThis as {
    process?: { env?: EnvSource };
    Bun?: { env?: EnvSource };
    Deno?: { env?: { toObject(): EnvSource } };
  };
  const source = runtime.process?.env ?? runtime.Bun?.env ?? runtime.Deno?.env?.toObject();
  if (source === undefined) throw new TypeError('defineEnv: this runtime has no process.env; pass the env object (Workers: env.parse(env) or withEnv)');
  return source;
}

function pathText(path: StandardSchemaV1.Issue['path']): string {
  return (path ?? []).map((part) => '.' + String(typeof part === 'object' ? part.key : part)).join('');
}

/** Sets an own property, even for a key named `__proto__` (plain assignment would change the prototype). */
function define(target: Record<string, unknown>, key: string, value: unknown): void {
  Object.defineProperty(target, key, { value, enumerable: true, writable: true, configurable: true });
}

/** Copy for logs: secrets and bindings replaced. */
function shown(values: Record<string, unknown>, shape: EnvShape): Record<string, unknown> {
  const copy: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(values)) {
    const schema = Object.hasOwn(shape, key) ? shape[key] : undefined;
    const mask = schema === undefined || value === undefined ? undefined : SHOWN_AS[kindOf(schema)];
    define(copy, key, mask ?? value);
  }
  return copy;
}

function seal<TShape extends EnvShape>(values: Record<string, unknown>, shape: TShape): EnvValues<TShape> {
  const view = (): Record<string, unknown> => shown(values, shape);
  Object.defineProperty(values, 'toJSON', { value: view });
  for (const hook of INSPECT_HOOKS) Object.defineProperty(values, hook, { value: view });
  // `values` holds exactly one validated output per key of `shape`.
  return Object.freeze(values) as EnvValues<TShape>;
}

/**
 * Declares the environment once and validates it at startup: missing or
 * invalid variables and bindings throw one `EnvError` listing all of them,
 * without their values. Call `parse` before `serve` (Node/Bun/Deno) or use
 * `withEnv` on Workers.
 */
export function defineEnv<const TShape extends EnvShape>(shape: TShape): EnvDefinition<TShape> {
  function safeParse(source: EnvSource = runtimeSource()): EnvResult<TShape> {
    const values: Record<string, unknown> = {};
    const issues: EnvIssue[] = [];
    for (const [key, schema] of Object.entries(shape)) {
      let result: StandardSchemaV1.Result<unknown> | Promise<StandardSchemaV1.Result<unknown>>;
      try {
        // Own properties only: `constructor` or `toString` must not read the prototype as a value.
        result = schema['~standard'].validate(Object.hasOwn(source, key) ? source[key] : undefined);
      } catch (error) {
        // The error message may quote the value: only its type is reported.
        issues.push({ key, message: `the schema threw (${error instanceof Error ? error.name : typeof error})` });
        continue;
      }
      if (result instanceof Promise) {
        result.catch(() => undefined);
        issues.push({ key, message: 'the schema validates asynchronously; use a synchronous schema' });
      } else if (result.issues !== undefined) {
        const trusted = schema['~standard'].vendor === OWN_VENDOR;
        const vendor = String(schema['~standard'].vendor);
        for (const issue of result.issues) {
          issues.push({ key: key + pathText(issue.path), message: trusted ? issue.message : `invalid value (schema "${vendor}"); the value is not shown` });
        }
      } else {
        define(values, key, result.value);
      }
    }
    return issues.length > 0 ? { ok: false, error: new EnvError(issues) } : { ok: true, env: seal(values, shape) };
  }

  return {
    shape,
    safeParse,
    parse(source) {
      const result = safeParse(source);
      if (!result.ok) throw result.error;
      return result.env;
    },
  };
}
