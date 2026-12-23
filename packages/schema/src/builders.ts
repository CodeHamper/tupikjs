/**
 * `@tupik/schema/builders`: a small, closed set of schema builders, for projects
 * that want typed validation without installing a validator library.
 *
 * ```ts
 * import * as s from '@tupik/schema/builders';
 *
 * export const Post = s.object({
 *   title: s.string({ min: 1 }),
 *   date: s.string({ format: 'date' }),
 *   tags: s.array(s.string()).default([]),
 *   draft: s.boolean().default(false),
 *   editorNotes: s.string().optional().secret(),
 * });
 * export type Post = s.Infer<typeof Post>;
 * ```
 *
 * Every node is a synchronous Standard Schema v1 (vendor `tupik`) that also
 * exposes its JSON Schema (`~standard.jsonSchema`) and its structure (`entries`,
 * `item`, `value`, `wrapped`, `options`), so `classify`, response and props
 * stripping and `@tupik/openapi` work with no converter.
 *
 * Behaviour worth knowing:
 * - An object is closed: undeclared keys are dropped from the output.
 * - `.optional()` accepts `undefined` only. A YAML `key:` with no value is
 *   `null`: add `.nullable()` for it.
 * - `.default(value)` applies to `undefined` only; an empty string stays `''`.
 * - `format: 'url'` accepts `http:` and `https:` URLs only.
 * - A field may be any synchronous Standard Schema (a Zod schema with a
 *   transform, for instance). One that validates asynchronously throws.
 * - There is no `.extend()`: spread the entries instead,
 *   `s.object({ ...Summary.entries, html: s.string() })`.
 * - Validation stops collecting after 100 issues.
 *
 * Non-goals, on purpose: no `transform` or `pipe`, no asynchronous `refine`,
 * no `discriminatedUnion`, `lazy`, `tuple`, `intersection` or `brand`, and no
 * message translation (i18n). A schema that needs one of these uses a
 * validator library for that field, inside an `object` built here.
 */
import { classify } from '@tupik/core';
import type { DataClass, InferSchemaOutput, StandardSchemaV1 } from '@tupik/core';

/** A JSON Schema (draft 2020-12) node. */
export type JsonSchema = Record<string, unknown>;

/** Returns a message when `value` is not acceptable, `undefined` when it is. */
export type Check<TValue> = (value: TValue) => string | undefined;

export interface StandardProps<TOutput, TInput> {
  readonly version: 1;
  readonly vendor: 'tupik';
  /** Always synchronous. */
  readonly validate: (value: unknown) => StandardSchemaV1.Result<TOutput>;
  /** Type-level only: never set at runtime. */
  readonly types?: { readonly input: TInput; readonly output: TOutput } | undefined;
  /** Standard JSON Schema. The node is always described as draft 2020-12. */
  readonly jsonSchema: { readonly input: () => JsonSchema; readonly output: () => JsonSchema };
}

export type SchemaKind =
  | 'string'
  | 'number'
  | 'boolean'
  | 'enum'
  | 'literal'
  | 'array'
  | 'record'
  | 'union'
  | 'object'
  | 'optional'
  | 'nullable'
  | 'default';

/** A builder node. Nodes are immutable: every modifier returns a new node. */
export interface Schema<TOutput, TInput = TOutput> extends StandardSchemaV1<TInput, TOutput> {
  readonly '~standard': StandardProps<TOutput, TInput>;
  readonly kind: SchemaKind;
  /** Also accepts `undefined` (a missing object key). */
  optional(): Wrapper<'optional', this, TOutput | undefined, TInput | undefined>;
  /** Also accepts `null`. */
  nullable(): Wrapper<'nullable', this, TOutput | null, TInput | null>;
  /** `undefined` becomes `value` (a fresh copy each time when it is an object or an array). */
  default(value: Exclude<TOutput, undefined>): Wrapper<'default', this, Exclude<TOutput, undefined>, TInput | undefined>;
  /** Marks the field `secret`, as `classify(schema, 'secret')` does: cut from returned objects and `ctx.json`, not from a hand-built `Response`. */
  secret(): this;
  /** Marks the field `pii`, as `classify(schema, 'pii')` does. */
  pii(): this;
  /** Escape hatch: a synchronous test that runs once the value has passed every other rule. */
  check(test: Check<TOutput>): this;
}

export interface Wrapper<TKind extends SchemaKind, TWrapped, TOutput, TInput> extends Schema<TOutput, TInput> {
  readonly kind: TKind;
  readonly wrapped: TWrapped;
}

/** Output type of a schema (a builder node or any Standard Schema). */
export type Infer<TSchema extends StandardSchemaV1> = InferSchemaOutput<TSchema>;

/** Input type of a schema, `unknown` when it does not declare one. */
export type InferInput<TSchema> = TSchema extends { readonly '~standard': { readonly types?: infer TTypes } }
  ? NonNullable<TTypes> extends { readonly input: infer TInput }
    ? TInput
    : unknown
  : unknown;

/** Fields of an `object`: builder nodes or any synchronous Standard Schema. */
export type Entries = Readonly<Record<string, StandardSchemaV1>>;

type Flat<T> = { [K in keyof T]: T[K] } & {};
type OutputOf<TSchema> = TSchema extends StandardSchemaV1 ? Infer<TSchema> : never;
type OptionalOutputKeys<T> = { [K in keyof T]: undefined extends OutputOf<T[K]> ? K : never }[keyof T];
type OptionalInputKeys<T> = { [K in keyof T]: undefined extends InferInput<T[K]> ? K : never }[keyof T];

export type ObjectOutput<T extends Entries> = Flat<
  { -readonly [K in Exclude<keyof T, OptionalOutputKeys<T>>]: OutputOf<T[K]> } & {
    -readonly [K in OptionalOutputKeys<T>]?: OutputOf<T[K]>;
  }
>;
export type ObjectInput<T extends Entries> = Flat<
  { -readonly [K in Exclude<keyof T, OptionalInputKeys<T>>]: InferInput<T[K]> } & {
    -readonly [K in OptionalInputKeys<T>]?: InferInput<T[K]>;
  }
>;

export interface ObjectSchema<T extends Entries> extends Schema<ObjectOutput<T>, ObjectInput<T>> {
  readonly kind: 'object';
  readonly entries: T;
}
export interface ArraySchema<T extends StandardSchemaV1> extends Schema<OutputOf<T>[], InferInput<T>[]> {
  readonly kind: 'array';
  readonly item: T;
}
export interface RecordSchema<T extends StandardSchemaV1> extends Schema<Record<string, OutputOf<T>>, Record<string, InferInput<T>>> {
  readonly kind: 'record';
  readonly value: T;
}
export interface UnionSchema<T extends readonly StandardSchemaV1[]> extends Schema<OutputOf<T[number]>, InferInput<T[number]>> {
  readonly kind: 'union';
  readonly options: T;
}
export interface EnumSchema<T extends string | number> extends Schema<T> {
  readonly kind: 'enum';
  readonly values: readonly T[];
}

export interface StringOptions {
  /** Fewest characters. */
  readonly min?: number;
  /** Most characters. */
  readonly max?: number;
  /** Tested after `min`, `max` and `format`: set `max` to bound what an expensive pattern sees. */
  readonly pattern?: RegExp;
  /** The value stays a string: `'date'` is `YYYY-MM-DD`, `'date-time'` is ISO 8601 with a time zone. */
  readonly format?: 'email' | 'url' | 'date' | 'date-time';
  readonly check?: Check<string>;
}
export interface NumberOptions {
  readonly min?: number;
  readonly max?: number;
  /** Whole numbers only. */
  readonly int?: boolean;
  /** Also accepts a numeric string (`'42'`), as query strings and forms send. */
  readonly coerce?: boolean;
  readonly check?: Check<number>;
}
export interface BooleanOptions {
  /**
   * Also accepts form values: `'on'`, `'true'`, `'1'`, `'yes'` are `true`;
   * `'off'`, `'false'`, `'0'`, `'no'`, `''` and a missing field are `false`.
   */
  readonly coerce?: boolean;
  readonly check?: Check<boolean>;
}
export interface ArrayOptions<TItem> {
  /** Fewest items. */
  readonly min?: number;
  /** Most items. */
  readonly max?: number;
  readonly check?: Check<TItem[]>;
}

type Path = PropertyKey[];
type Issues = StandardSchemaV1.Issue[];
type Run = (value: unknown, path: Path, issues: Issues) => unknown;
/** `input` is true for the input schema (a field with a default is not required there). */
type ToJson = (input: boolean) => JsonSchema;

interface Spec {
  readonly kind: SchemaKind;
  readonly run: Run;
  readonly json: ToJson;
  /** Structure the data-class walker of `@tupik/core` reads. */
  readonly entries?: Entries;
  readonly item?: StandardSchemaV1;
  readonly value?: StandardSchemaV1;
  readonly wrapped?: Node;
  readonly options?: readonly StandardSchemaV1[];
  readonly values?: readonly unknown[];
}

/** A hostile input cannot make a validation collect an unbounded list of issues. */
const MAX_ISSUES = 100;

const fail = (issues: Issues, path: Path, message: string): undefined => void issues.push({ message, path: [...path] });
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

// Comments inside this class sit in the method bodies: the bundler keeps a comment placed between members.
class Node {
  declare readonly kind: SchemaKind;
  declare readonly run: Run;
  declare readonly json: ToJson;
  declare readonly '~standard': StandardProps<unknown, unknown>;

  constructor(spec: Spec) {
    const { run, json } = spec;
    const standard: StandardProps<unknown, unknown> = {
      version: 1,
      vendor: 'tupik',
      validate: (value) => {
        const issues: Issues = [];
        const output = run(value, [], issues);
        return issues.length > 0 ? { issues } : { value: output };
      },
      jsonSchema: { input: () => json(true), output: () => json(false) },
    };
    Object.assign(this, spec, { '~standard': standard });
  }

  with(spec: Partial<Spec>): Node {
    // A copy: a wrapper, or the same node with another `run` (so marking it does not mark the original).
    return new Node({ ...this, ...spec });
  }

  wrap(kind: SchemaKind, accepted: unknown, spec?: Partial<Spec>, replace?: () => unknown): Node {
    // A new node, not a copy: a wrapper has `wrapped` and none of the structure of what it wraps.
    return new Node({
      kind,
      run: (value, path, issues) => (value === accepted ? (replace === undefined ? value : replace()) : this.run(value, path, issues)),
      json: this.json,
      wrapped: this,
      ...spec,
    });
  }

  optional(): Node {
    return this.wrap('optional', undefined);
  }

  nullable(): Node {
    return this.wrap('nullable', null, { json: (input) => ({ anyOf: [this.json(input), { type: 'null' }] }) });
  }

  default(fallback: unknown): Node {
    return this.wrap(
      'default',
      undefined,
      { json: (input) => ({ ...this.json(input), default: fallback }) },
      () => (isRecord(fallback) || Array.isArray(fallback) ? structuredClone(fallback) : fallback),
    );
  }

  check(test: Check<unknown>): Node {
    return this.with({
      run: (value, path, issues) => {
        const before = issues.length;
        const output = this.run(value, path, issues);
        const message = issues.length === before ? test(output) : undefined;
        if (message !== undefined) fail(issues, path, message);
        return output;
      },
    });
  }

  secret(dataClass: DataClass = 'secret'): Node {
    // The Standard Schema type of a Node is erased here; classify only needs the object identity.
    return classify(this.with({}) as Node & StandardSchemaV1, dataClass);
  }

  pii(): Node {
    return this.secret('pii');
  }
}

/**
 * Builds a node under its public type. `Node` implements every member of
 * `Schema` at runtime, but its methods are typed loosely (they return `Node`),
 * so the precise public type is asserted once, here.
 */
function build<TSchema>(spec: Spec, check?: Check<never>): TSchema {
  const node = new Node(spec);
  return (check === undefined ? node : node.check(check as Check<unknown>)) as unknown as TSchema;
}

/** Runs a field: a builder node shares the issue list, any other Standard Schema runs through its contract. */
function runSchema(schema: StandardSchemaV1, value: unknown, path: Path, issues: Issues): unknown {
  if (schema instanceof Node) return schema.run(value, path, issues);
  const result = schema['~standard'].validate(value);
  if (result instanceof Promise) {
    // Nobody awaits it: a rejection must not become an unhandled one.
    result.catch(() => undefined);
    throw new TypeError(`@tupik/schema/builders: the schema at "${path.join('.')}" is asynchronous: builders only run synchronous schemas`);
  }
  for (const issue of result.issues ?? []) {
    if (issues.length < MAX_ISSUES) issues.push({ message: issue.message, path: [...path, ...(issue.path ?? [])] });
  }
  return result.issues === undefined ? result.value : undefined;
}

function jsonOf(schema: StandardSchemaV1, input: boolean): JsonSchema {
  if (schema instanceof Node) return schema.json(input);
  // Any other library: its Standard JSON Schema, or the `jsonSchema` it carries. `{}` (any value) when it has
  // none or cannot be described (a Zod transform throws): the field is then kept whole, not cut.
  const standard = schema['~standard'] as { readonly jsonSchema?: Partial<Record<'input' | 'output', (options: { target: string }) => unknown>> };
  let own: unknown;
  try {
    own = standard.jsonSchema?.[input ? 'input' : 'output']?.({ target: 'draft-2020-12' }) ?? (schema as { jsonSchema?: unknown }).jsonSchema;
  } catch {
    // Described as any value, below.
  }
  return isRecord(own) ? own : {};
}

/** Runs `each` for every key with the key pushed on `path`, until the issue limit is reached. */
function forKeys<TKey extends PropertyKey>(keys: Iterable<TKey>, path: Path, issues: Issues, each: (key: TKey) => void): void {
  const at = path.length;
  for (const key of keys) {
    if (issues.length >= MAX_ISSUES) break;
    path[at] = key;
    each(key);
  }
  path.length = at;
}

/** The run of `record` and `object`: `keysOf` lists the keys to read, `fieldOf` gives the schema of one. */
function runKeyed(keysOf: (input: Record<string, unknown>) => readonly string[], fieldOf: (key: string) => StandardSchemaV1): Run {
  return (input, path, issues) => {
    if (!isRecord(input)) return fail(issues, path, 'must be an object');
    const output: Record<string, unknown> = {};
    forKeys(keysOf(input), path, issues, (key) => {
      // Own keys only: `constructor` or `toString` are not read from `Object.prototype`.
      const value = runSchema(fieldOf(key), Object.hasOwn(input, key) ? input[key] : undefined, path, issues);
      // defineProperty, not assignment: a `__proto__` key stays a key instead of replacing the prototype.
      if (value !== undefined) Object.defineProperty(output, key, { value, enumerable: true, writable: true, configurable: true });
    });
    return output;
  };
}

/** The length limit (an address has at most 254 characters) also bounds the backtracking of the pattern. */
const isEmail = (text: string): boolean => text.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text);
const isUrl = (text: string): boolean => /^https?:\/\//i.test(text) && URL.canParse(text);
/** A real calendar day: `2025-02-30` parses, but does not print back as itself. */
const isDate = (text: string): boolean =>
  /^\d{4}-\d\d-\d\d$/.test(text) && !Number.isNaN(Date.parse(text)) && new Date(text).toISOString().startsWith(text);
const isDateTime = (text: string): boolean =>
  /^.{10}T\d\d:\d\d(:\d\d(\.\d{1,9})?)?(Z|[+-]\d\d:\d\d)$/.test(text) && isDate(text.slice(0, 10)) && !Number.isNaN(Date.parse(text));

const FORMATS = {
  email: [isEmail, 'email', 'an email address'],
  url: [isUrl, 'uri', 'an http or https URL'],
  date: [isDate, 'date', 'a date (YYYY-MM-DD)'],
  'date-time': [isDateTime, 'date-time', 'an ISO 8601 date and time'],
} as const;

/** Copy of `source` without its `undefined` values (a JSON round trip drops them). */
const defined = (source: JsonSchema): JsonSchema => JSON.parse(JSON.stringify(source)) as JsonSchema;

/** The message for a `size` outside `min`..`max`; `unit` names what is counted (none for a plain number). */
function outside(size: number, min: number | undefined, max: number | undefined, unit?: string): string | undefined {
  const under = min !== undefined && size < min;
  const limit = under ? min : max !== undefined && size > max ? max : undefined;
  if (limit === undefined) return undefined;
  const bound = `at ${under ? 'least' : 'most'} ${limit}`;
  return unit === undefined ? `must be ${bound}` : `must have ${bound} ${unit}${limit === 1 ? '' : 's'}`;
}

/** The run of a node with no children: `test` returns the message of the first rule the (converted) value breaks. */
function runLeaf(test: (value: unknown) => string | undefined, convert?: (raw: unknown) => unknown): Run {
  return (raw, path, issues) => {
    const value = convert === undefined ? raw : convert(raw);
    const message = test(value);
    return message === undefined ? value : fail(issues, path, message);
  };
}

/** Text. */
export function string(options: StringOptions = {}): Schema<string> {
  const { min, max, pattern } = options;
  const format = options.format === undefined ? undefined : FORMATS[options.format];
  return build(
    {
      kind: 'string',
      run: runLeaf((value) => {
        if (typeof value !== 'string') return 'must be a string';
        const message = outside(value.length, min, max, 'character');
        if (message !== undefined) return message;
        if (format !== undefined && !format[0](value)) return 'must be ' + format[2];
        if (pattern === undefined) return undefined;
        // A `g` or `y` pattern keeps `lastIndex` between calls: every test starts from the first character.
        pattern.lastIndex = 0;
        return pattern.test(value) ? undefined : 'does not match the expected format';
      }),
      json: () => defined({ type: 'string', minLength: min, maxLength: max, format: format?.[1], pattern: pattern?.source }),
    },
    options.check,
  );
}

/** A finite number (`NaN` and `Infinity` are refused). */
export function number(options: NumberOptions & { readonly coerce: true }): Schema<number, number | string>;
export function number(options?: NumberOptions): Schema<number>;
export function number(options: NumberOptions = {}): Schema<number, number | string> {
  const { min, max, int } = options;
  return build(
    {
      kind: 'number',
      run: runLeaf(
        (value) => {
          if (typeof value !== 'number' || !Number.isFinite(value)) return 'must be a number';
          return int === true && !Number.isInteger(value) ? 'must be an integer' : outside(value, min, max);
        },
        options.coerce === true ? (raw) => (typeof raw === 'string' && raw.trim() !== '' ? Number(raw) : raw) : undefined,
      ),
      json: () => defined({ type: int === true ? 'integer' : 'number', minimum: min, maximum: max }),
    },
    options.check,
  );
}

const TRUE_WORDS: readonly unknown[] = ['true', '1', 'yes', 'on'];
const FALSE_WORDS: readonly unknown[] = ['false', '0', 'no', 'off', '', undefined];

/** `true` or `false`. */
export function boolean(options: BooleanOptions & { readonly coerce: true }): Schema<boolean, boolean | string | undefined>;
export function boolean(options?: BooleanOptions): Schema<boolean>;
export function boolean(options: BooleanOptions = {}): Schema<boolean, boolean | string | undefined> {
  return build(
    {
      kind: 'boolean',
      run: runLeaf(
        (value) => (typeof value === 'boolean' ? undefined : 'must be true or false'),
        options.coerce === true
          ? (raw) => {
              const word = typeof raw === 'string' ? raw.trim().toLowerCase() : raw;
              return TRUE_WORDS.includes(word) || (FALSE_WORDS.includes(word) ? false : raw);
            }
          : undefined,
      ),
      json: () => ({ type: 'boolean' }),
    },
    options.check,
  );
}

/** One of a fixed list of strings or numbers; the output type is their union. Exported as `enum`. */
function enumOf<const TValue extends string | number>(values: readonly TValue[]): EnumSchema<TValue> {
  return build({
    kind: 'enum',
    run: runLeaf((value) => ((values as readonly unknown[]).includes(value) ? undefined : `must be one of: ${values.join(', ')}`)),
    json: () => ({ enum: [...values] }),
    values,
  });
}
export { enumOf as enum };

/** Exactly `value`. */
export function literal<const TValue extends string | number | boolean | null>(value: TValue): Schema<TValue> {
  return build({
    kind: 'literal',
    run: runLeaf((input) => (input === value ? undefined : `must be ${JSON.stringify(value)}`)),
    json: () => ({ const: value }),
  });
}

/** A list of `item`. */
export function array<TItem extends StandardSchemaV1>(item: TItem, options: ArrayOptions<OutputOf<TItem>> = {}): ArraySchema<TItem> {
  const { min, max } = options;
  return build(
    {
      kind: 'array',
      run: (value, path, issues) => {
        if (!Array.isArray(value)) return fail(issues, path, 'must be a list');
        const message = outside(value.length, min, max, 'item');
        if (message !== undefined) return fail(issues, path, message);
        const output: unknown[] = [];
        // `keys()` also lists the holes of a sparse array: each is validated as `undefined`.
        forKeys(value.keys(), path, issues, (index) => output.push(runSchema(item, value[index], path, issues)));
        return output;
      },
      json: (input) => defined({ type: 'array', items: jsonOf(item, input), minItems: min, maxItems: max }),
      item,
    },
    options.check,
  );
}

/** A dictionary: any string key, every value a `value`. */
export function record<TValue extends StandardSchemaV1>(value: TValue): RecordSchema<TValue> {
  return build({
    kind: 'record',
    run: runKeyed(Object.keys, () => value),
    json: (input) => ({ type: 'object', additionalProperties: jsonOf(value, input) }),
    value,
  });
}

/** The first of `options` that accepts the value, tried in order. */
export function union<const TOptions extends readonly StandardSchemaV1[]>(options: TOptions): UnionSchema<TOptions> {
  return build({
    kind: 'union',
    run: (value, path, issues) => {
      for (const option of options) {
        const own: Issues = [];
        const output = runSchema(option, value, path, own);
        if (own.length === 0) return output;
      }
      return fail(issues, path, 'matches none of the allowed types');
    },
    json: (input) => ({ anyOf: options.map((option) => jsonOf(option, input)) }),
    options,
  });
}

/**
 * An object with exactly these fields: undeclared keys are dropped. A field
 * is a builder node or any synchronous Standard Schema.
 */
export function object<const TEntries extends Entries>(entries: TEntries, options: { readonly check?: Check<ObjectOutput<TEntries>> } = {}): ObjectSchema<TEntries> {
  const keys = Object.keys(entries);
  // Every key comes from `keys`, so the field is there.
  const fieldOf = (key: string): StandardSchemaV1 => entries[key] as StandardSchemaV1;
  return build(
    {
      kind: 'object',
      run: runKeyed(() => keys, fieldOf),
      json: (input) => ({
        type: 'object',
        properties: Object.fromEntries(keys.map((key) => [key, jsonOf(fieldOf(key), input)])),
        required: keys.filter((key) => {
          // A key is required unless its field takes `undefined`, which is found by running the field on it. On
          // output, a field that turns `undefined` into a value (a default, a coerced boolean) is required too. A
          // field of another library is never required: it is not run here, so what it does with `undefined` is
          // not known.
          const field = fieldOf(key);
          const issues: Issues = [];
          return field instanceof Node && (field.run(undefined, [], issues) !== undefined ? !input : issues.length > 0);
        }),
        additionalProperties: false,
      }),
      entries,
    },
    options.check,
  );
}
