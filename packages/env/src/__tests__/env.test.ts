import { inspect } from 'node:util';
import { describe, expect, expectTypeOf, it } from 'vitest';
import { binding, boolean, defineEnv, EnvError, number, oneOf, secret, string, url } from '../index.js';
import type { D1Like, InferEnv, KVLike, StandardSchemaV1 } from '../index.js';

const SECRET = 'x'.repeat(40);
const d1 = { prepare: () => ({}), batch: async () => [] };
const kv = { get: async () => null, put: async () => undefined, delete: async () => undefined };

/** A Zod-like synchronous Standard Schema (with the spec's `types` carrier). */
function port(): StandardSchemaV1<unknown, number> {
  return {
    '~standard': {
      version: 1,
      vendor: 'fake',
      validate: (value) => {
        const parsed = Number(value);
        return Number.isInteger(parsed) && parsed > 0 && parsed < 65536 ? { value: parsed } : { issues: [{ message: 'must be a port number' }] };
      },
    },
  };
}

const app = defineEnv({
  JWT_SECRET: secret({ minLength: 32 }),
  DB: binding.d1(),
  CACHE: binding.kv(),
  PUBLIC_URL: url(),
  MODE: oneOf(['development', 'production']),
  PORT: port(),
  WORKERS: number({ integer: true, min: 1, default: 2 }),
  DEBUG: boolean({ default: false }),
  REGION: string({ optional: true }),
});

const valid = {
  JWT_SECRET: SECRET,
  DB: d1,
  CACHE: kv,
  PUBLIC_URL: 'https://api.example.com',
  MODE: 'production',
  PORT: '8787',
};

describe('defineEnv().parse', () => {
  it('returns typed values, converting strings and applying defaults', () => {
    const env = app.parse(valid);
    expect(env.JWT_SECRET).toBe(SECRET);
    expect(env.DB).toBe(d1);
    expect(env.CACHE).toBe(kv);
    expect(env.PORT).toBe(8787);
    expect(env.WORKERS).toBe(2);
    expect(env.DEBUG).toBe(false);
    expect(env.REGION).toBeUndefined();
    expectTypeOf(env.JWT_SECRET).toEqualTypeOf<string>();
    expectTypeOf(env.DB).toEqualTypeOf<D1Like>();
    expectTypeOf(env.CACHE).toEqualTypeOf<KVLike>();
    expectTypeOf(env.MODE).toEqualTypeOf<'development' | 'production'>();
    expectTypeOf(env.PORT).toEqualTypeOf<number>();
    expectTypeOf(env.WORKERS).toEqualTypeOf<number>();
    expectTypeOf(env.REGION).toEqualTypeOf<string | undefined>();
    expectTypeOf<InferEnv<typeof app>>().toEqualTypeOf<typeof env>();
  });

  it('lists every problem at once and never prints a value', () => {
    let error: unknown;
    try {
      app.parse({ JWT_SECRET: 'short-but-secret-value', DB: 'not a binding', PUBLIC_URL: 'ftp://files', MODE: 'staging', PORT: '99999', WORKERS: 'many' });
    } catch (caught) {
      error = caught;
    }
    expect(error).toBeInstanceOf(EnvError);
    const envError = error as EnvError;
    expect(envError.issues).toEqual([
      { key: 'JWT_SECRET', message: 'must have at least 32 characters' },
      { key: 'DB', message: 'expected a D1 database binding (prepare, batch)' },
      { key: 'CACHE', message: 'missing KV namespace binding' },
      { key: 'PUBLIC_URL', message: 'must be a http: or https: URL' },
      { key: 'MODE', message: 'must be one of: development, production' },
      { key: 'PORT', message: 'invalid value (schema "fake"); the value is not shown' },
      { key: 'WORKERS', message: 'must be a number' },
    ]);
    expect(envError.message).toBe(
      'Invalid environment (7 problems):\n' + envError.issues.map((issue) => `  - ${issue.key}: ${issue.message}`).join('\n'),
    );
    for (const leak of ['short-but-secret-value', 'not a binding', 'staging', '99999', 'many']) expect(envError.message).not.toContain(leak);
  });

  it('treats an empty string as missing', () => {
    expect(() => app.parse({ ...valid, JWT_SECRET: '' })).toThrow('JWT_SECRET: is required');
  });

  it('reads process.env when no source is given', () => {
    const env = defineEnv({ TUPIK_ENV_TEST: string() });
    process.env['TUPIK_ENV_TEST'] = 'on';
    try {
      expect(env.parse().TUPIK_ENV_TEST).toBe('on');
    } finally {
      delete process.env['TUPIK_ENV_TEST'];
    }
  });

  it('safeParse returns the error instead of throwing', () => {
    const result = app.safeParse({});
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.issues.map((issue) => issue.key)).toContain('DB');
    expect(app.safeParse(valid).ok).toBe(true);
  });
});

describe('secret values stay out of logs', () => {
  it('JSON.stringify and console/inspect redact secrets and bindings', () => {
    const env = app.parse(valid);
    const json = JSON.stringify(env);
    expect(JSON.parse(json)).toMatchObject({ JWT_SECRET: '[redacted]', DB: '[binding]', MODE: 'production', PORT: 8787 });
    expect(inspect(env)).not.toContain(SECRET);
    expect(inspect(env)).toContain('[redacted]');
    expect(Object.keys(env)).toEqual(Object.keys(app.shape));
    expect(Object.isFrozen(env)).toBe(true);
  });
});

describe('field builders', () => {
  const parseOne = <T>(field: StandardSchemaV1<unknown, T>, raw: unknown): T => defineEnv({ X: field }).parse({ X: raw }).X;
  const problem = (field: StandardSchemaV1, raw: unknown): string | undefined => {
    const result = defineEnv({ X: field }).safeParse({ X: raw });
    return result.ok ? undefined : result.error.issues[0]?.message;
  };

  it('string checks length and pattern, and accepts Workers JSON vars', () => {
    expect(parseOne(string({ pattern: /^[a-z]+$/ }), 'abc')).toBe('abc');
    expect(problem(string({ pattern: /^[a-z]+$/ }), 'ABC')).toBe('does not match the expected format');
    expect(problem(string({ minLength: 4 }), 'abc')).toBe('must have at least 4 characters');
    expect(parseOne(string(), 42)).toBe('42');
    expect(problem(string(), { a: 1 })).toBe('must be a string');
  });

  it('number converts and checks bounds', () => {
    expect(parseOne(number(), '1.5')).toBe(1.5);
    expect(parseOne(number(), 3)).toBe(3);
    expect(problem(number({ integer: true }), '1.5')).toBe('must be an integer');
    expect(problem(number({ min: 2 }), '1')).toBe('must be at least 2');
    expect(problem(number({ max: 2 }), '3')).toBe('must be at most 2');
    expect(problem(number(), ' ')).toBe('must be a number');
  });

  it('boolean reads the usual spellings', () => {
    for (const raw of ['true', '1', 'yes', 'on', true]) expect(parseOne(boolean(), raw)).toBe(true);
    for (const raw of ['false', '0', 'no', 'off', false]) expect(parseOne(boolean(), raw)).toBe(false);
    expect(problem(boolean(), 'maybe')).toBe('must be true or false');
  });

  it('boolean rejects prototype names instead of reading Object.prototype', () => {
    for (const raw of ['constructor', '__proto__', 'toString', 'hasOwnProperty']) expect(problem(boolean(), raw)).toBe('must be true or false');
  });

  it('url takes protocols written without the colon', () => {
    expect(parseOne(url({ protocols: ['https'] }), 'https://example.test')).toBe('https://example.test');
    expect(problem(url({ protocols: ['https'] }), 'http://example.test')).toBe('must be a https: URL');
  });

  it('an optional variable named like an Object.prototype member is missing, not the inherited value', () => {
    const env = defineEnv({ constructor: string({ optional: true }), toString: string({ optional: true }) }).parse({});
    expect(env.constructor).toBeUndefined();
    expect(env.toString).toBeUndefined();
  });

  it('a variable named __proto__ is kept as an own value', () => {
    const shape = { ['__proto__']: string({ optional: true }) };
    const env = defineEnv(shape).parse({ ['__proto__']: 'kept' } as Record<string, unknown>);
    expect(Object.getPrototypeOf(env)).toBe(Object.prototype);
    expect(Object.hasOwn(env, '__proto__')).toBe(true);
    expect(Object.getOwnPropertyDescriptor(env, '__proto__')?.value).toBe('kept');
  });

  it('url accepts the listed protocols', () => {
    expect(parseOne(url({ protocols: ['postgres:'] }), 'postgres://db/app')).toBe('postgres://db/app');
    expect(problem(url(), 'not a url')).toBe('must be a valid URL');
  });

  it('url matches protocols whatever the case of the listed names', () => {
    expect(parseOne(url({ protocols: ['HTTPS:'] }), 'https://example.test')).toBe('https://example.test');
  });

  it('string pattern with g or y flags validates every value, not every other one', () => {
    for (const pattern of [/^[a-z]+$/g, /^[a-z]+$/y]) {
      const field = string({ pattern });
      expect(parseOne(field, 'abc')).toBe('abc');
      expect(parseOne(field, 'def')).toBe('def');
    }
  });

  it('oneOf keeps the literal union and a default', () => {
    const field = oneOf(['a', 'b'], { default: 'a' });
    expect(defineEnv({ X: field }).parse({}).X).toBe('a');
  });

  it('secret has no default and is required unless optional', () => {
    expect(problem(secret(), undefined)).toBe('is required');
    expect(defineEnv({ X: secret({ optional: true }) }).parse({}).X).toBeUndefined();
  });

  it.each<[string, StandardSchemaV1, object, string]>([
    ['d1', binding.d1(), d1, 'D1 database'],
    ['kv', binding.kv(), kv, 'KV namespace'],
    ['r2', binding.r2(), { get() {}, put() {}, head() {} }, 'R2 bucket'],
    ['queue', binding.queue(), { send() {}, sendBatch() {} }, 'Queue'],
    ['durableObject', binding.durableObject(), { idFromName() {}, get() {} }, 'Durable Object namespace'],
    ['rateLimit', binding.rateLimit(), { limit() {} }, 'Rate Limit'],
    ['service', binding.service(), { fetch() {} }, 'Service binding'],
  ])('binding.%s is checked by duck typing', (_kind, field, good, label) => {
    expect(parseOne(field, good)).toBe(good);
    expect(problem(field, {})).toMatch(new RegExp(`^expected a ${label} binding`));
    expect(problem(field, undefined)).toBe(`missing ${label} binding`);
  });

  it('binding methods may live on the prototype (real Workers bindings)', () => {
    class Namespace {
      idFromName(): void {}
      get(): void {}
    }
    const instance = new Namespace();
    expect(parseOne(binding.durableObject(), instance)).toBe(instance);
  });

  it('reports a Standard Schema that is async or throws, with nested paths', () => {
    const asyncSchema: StandardSchemaV1<unknown, string> = {
      '~standard': { version: 1, vendor: 'fake', validate: async (value) => ({ value: String(value) }) },
    };
    const throwing: StandardSchemaV1<unknown, string> = {
      '~standard': {
        version: 1,
        vendor: 'fake',
        validate: () => {
          throw new Error('value super-secret is bad');
        },
      },
    };
    const nested: StandardSchemaV1<unknown, string> = {
      '~standard': { version: 1, vendor: 'fake', validate: () => ({ issues: [{ message: 'bad host', path: [{ key: 'host' }] }] }) },
    };
    const result = defineEnv({ A: asyncSchema, B: throwing, C: nested }).safeParse({ A: 'a', B: 'super-secret', C: '{}' });
    expect(result.ok ? [] : result.error.issues).toEqual([
      { key: 'A', message: 'the schema validates asynchronously; use a synchronous schema' },
      { key: 'B', message: 'the schema threw (Error)' },
      { key: 'C.host', message: 'invalid value (schema "fake"); the value is not shown' },
    ]);
  });
});
