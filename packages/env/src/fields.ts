import type { StandardSchemaV1 } from './standard-schema.js';

/** How a variable is shown by `JSON.stringify`/`console.log` of the parsed env. */
export type FieldKind = 'var' | 'secret' | 'binding';

/** A Standard Schema built by `@tupik/env`; `kind` drives redaction. */
export interface EnvField<TOutput> extends StandardSchemaV1<unknown, TOutput> {
  readonly kind: FieldKind;
}

export interface FieldOptions<TValue> {
  /** Missing (or empty) is allowed and gives `undefined`. */
  readonly optional?: boolean;
  /** Value used when the variable is missing or empty. */
  readonly default?: TValue;
}

/** Output type after `optional`/`default`. */
export type Resolve<TValue, TOptions> = TOptions extends { readonly default: unknown }
  ? TValue
  : TOptions extends { readonly optional: true }
    ? TValue | undefined
    : TValue;

/** A failed conversion; the message never contains the value. */
export class Invalid {
  constructor(readonly message: string) {}
}

/** `vendor` of the schemas this package builds. Their messages name no value; other schemas' messages are not trusted. */
export const OWN_VENDOR = 'tupik-env';

const fail = (message: string): StandardSchemaV1.FailureResult => ({ issues: [{ message }] });

/** Shared missing/default handling; `convert` only sees present values. */
export function field<TOutput>(
  kind: FieldKind,
  options: FieldOptions<unknown> | undefined,
  convert: (raw: unknown) => unknown,
  missing = 'is required',
): EnvField<TOutput> {
  return {
    kind,
    '~standard': {
      version: 1,
      vendor: OWN_VENDOR,
      validate(raw) {
        if (raw === undefined || raw === null || raw === '') {
          if (options?.default !== undefined) return { value: options.default as TOutput };
          if (options?.optional === true) return { value: undefined as TOutput };
          return fail(missing);
        }
        const value = convert(raw);
        // `convert` returns either an `Invalid` or a value of the declared output type.
        return value instanceof Invalid ? fail(value.message) : { value: value as TOutput };
      },
    },
  };
}

/** Workers `vars` may be JSON numbers/booleans; anything else must be a string. */
function asText(raw: unknown): string | Invalid {
  if (typeof raw === 'string') return raw;
  if (typeof raw === 'number' || typeof raw === 'boolean') return String(raw);
  return new Invalid('must be a string');
}

export interface StringOptions extends FieldOptions<string> {
  readonly minLength?: number;
  readonly pattern?: RegExp;
}

function checkText(options: StringOptions | undefined): (raw: unknown) => string | Invalid {
  return (raw) => {
    const text = asText(raw);
    if (text instanceof Invalid) return text;
    if (options?.minLength !== undefined && text.length < options.minLength) return new Invalid(`must have at least ${options.minLength} characters`);
    if (options?.pattern !== undefined) {
      // A `g` or `y` pattern keeps `lastIndex` between calls: every check starts from the first character.
      options.pattern.lastIndex = 0;
      if (!options.pattern.test(text)) return new Invalid('does not match the expected format');
    }
    return text;
  };
}

/** Plain text variable. */
export function string<const TOptions extends StringOptions = {}>(options?: TOptions): EnvField<Resolve<string, TOptions>> {
  return field('var', options, checkText(options));
}

export type SecretOptions = Omit<StringOptions, 'default'>;

/** Text that must not leak: redacted from `JSON.stringify`/`console.log` of the env. No default on purpose. */
export function secret<const TOptions extends SecretOptions = {}>(options?: TOptions): EnvField<Resolve<string, TOptions>> {
  return field('secret', options, checkText(options));
}

export interface UrlOptions extends FieldOptions<string> {
  /** Accepted protocols. Default `['http:', 'https:']`. */
  readonly protocols?: readonly string[];
}

/** Absolute URL (kept as the original string). */
export function url<const TOptions extends UrlOptions = {}>(options?: TOptions): EnvField<Resolve<string, TOptions>> {
  // `https` and `HTTPS:` both mean `https:`, as `URL.protocol` reports it.
  const protocols = (options?.protocols ?? ['http:', 'https:']).map((protocol) => (protocol.endsWith(':') ? protocol : `${protocol}:`).toLowerCase());
  return field('var', options, (raw) => {
    const text = asText(raw);
    if (text instanceof Invalid) return text;
    let parsed: URL;
    try {
      parsed = new URL(text);
    } catch {
      return new Invalid('must be a valid URL');
    }
    return protocols.includes(parsed.protocol) ? text : new Invalid(`must be a ${protocols.join(' or ')} URL`);
  });
}

export interface NumberOptions extends FieldOptions<number> {
  readonly integer?: boolean;
  readonly min?: number;
  readonly max?: number;
}

/** Number parsed from text (`'8787'` → `8787`). */
export function number<const TOptions extends NumberOptions = {}>(options?: TOptions): EnvField<Resolve<number, TOptions>> {
  return field('var', options, (raw) => {
    const text = asText(raw);
    if (text instanceof Invalid) return text;
    const value = text.trim() === '' ? Number.NaN : Number(text);
    if (!Number.isFinite(value)) return new Invalid('must be a number');
    if (options?.integer === true && !Number.isInteger(value)) return new Invalid('must be an integer');
    if (options?.min !== undefined && value < options.min) return new Invalid(`must be at least ${options.min}`);
    if (options?.max !== undefined && value > options.max) return new Invalid(`must be at most ${options.max}`);
    return value;
  });
}

/** A `Map`, not a record: `constructor` or `__proto__` must not be found on `Object.prototype`. */
const BOOLEAN_WORDS: ReadonlyMap<string, boolean> = new Map([
  ['true', true],
  ['1', true],
  ['yes', true],
  ['on', true],
  ['false', false],
  ['0', false],
  ['no', false],
  ['off', false],
]);

/** `true/false`, `1/0`, `yes/no`, `on/off` (case-insensitive). */
export function boolean<const TOptions extends FieldOptions<boolean> = {}>(options?: TOptions): EnvField<Resolve<boolean, TOptions>> {
  return field('var', options, (raw) => {
    const text = asText(raw);
    if (text instanceof Invalid) return text;
    return BOOLEAN_WORDS.get(text.trim().toLowerCase()) ?? new Invalid('must be true or false');
  });
}

/** One of a fixed list of strings; the output type is their union. */
export function oneOf<const TValue extends string, const TOptions extends FieldOptions<NoInfer<TValue>> = {}>(
  values: readonly TValue[],
  options?: TOptions,
): EnvField<Resolve<TValue, TOptions>> {
  return field('var', options, (raw) => {
    const text = asText(raw);
    if (text instanceof Invalid) return text;
    return (values as readonly string[]).includes(text) ? text : new Invalid(`must be one of: ${values.join(', ')}`);
  });
}
