import { describe, expect, expectTypeOf, it } from 'vitest';
import { binding, boolean, defineEnv, number, oneOf, publicEnv, secret, string, url, withEnv } from '../index.js';
import type { StandardSchemaV1 } from '../index.js';

const kv = { get: async () => null, put: async () => undefined, delete: async () => undefined };

/** A schema that is not one of the builders: it carries no kind, and may give any value. */
const custom = <T>(value: T): StandardSchemaV1<unknown, T> => ({ '~standard': { version: 1, vendor: 'fake', validate: () => ({ value }) } });

const definition = defineEnv({
  API_URL: url(),
  STAGE: oneOf(['staging', 'production']),
  SENTRY_SAMPLE_RATE: number({ default: 0.1 }),
  BETA: boolean({ default: false }),
  REGION: string({ optional: true }),
  SESSION_SECRET: secret({ minLength: 8 }),
  CACHE: binding.kv(),
  LIMITS: custom({ max: 3 }),
});

const parse = (stage: 'staging' | 'production') =>
  definition.parse({ API_URL: `https://api.${stage}.example.com`, STAGE: stage, SESSION_SECRET: 'not-for-the-browser', CACHE: kv });

describe('publicEnv', () => {
  it('copies the listed variables, and nothing else', () => {
    const config = publicEnv(definition, parse('staging'), ['API_URL', 'STAGE', 'SENTRY_SAMPLE_RATE', 'BETA']);

    expect(config).toEqual({ API_URL: 'https://api.staging.example.com', STAGE: 'staging', SENTRY_SAMPLE_RATE: 0.1, BETA: false });
    expect(JSON.stringify(config)).not.toContain('not-for-the-browser');
    expect(Object.isFrozen(config)).toBe(true);
    expectTypeOf(config).toEqualTypeOf<Readonly<{ API_URL: string; STAGE: 'staging' | 'production'; SENTRY_SAMPLE_RATE: number; BETA: boolean }>>();
  });

  it('reads the values it is given: one definition serves every environment', () => {
    const keys = ['API_URL', 'STAGE'] as const;
    expect(publicEnv(definition, parse('staging'), keys).API_URL).toBe('https://api.staging.example.com');
    expect(publicEnv(definition, parse('production'), keys).API_URL).toBe('https://api.production.example.com');
  });

  it('leaves out a variable that has no value', () => {
    const config = publicEnv(definition, parse('staging'), ['REGION', 'STAGE']);
    expect(config).toEqual({ STAGE: 'staging' });
    expect('REGION' in config).toBe(false);
  });

  it('refuses a secret and a binding, naming the variable and never its value', () => {
    const env = parse('staging');
    expect(() => publicEnv(definition, env, ['API_URL', 'SESSION_SECRET'])).toThrow(
      'publicEnv: SESSION_SECRET is declared with secret(), so it cannot be public',
    );
    expect(() => publicEnv(definition, env, ['CACHE'])).toThrow('publicEnv: CACHE is a binding, so it cannot be public');
    try {
      publicEnv(definition, env, ['SESSION_SECRET']);
    } catch (error) {
      expect(String(error)).not.toContain('not-for-the-browser');
    }
  });

  it('refuses a name the definition does not declare, an inherited one included', () => {
    const env = parse('staging');
    expect(() => publicEnv(definition, env, ['NOPE' as never])).toThrow('publicEnv: NOPE is not declared in defineEnv');
    expect(() => publicEnv(definition, env, ['toString' as never])).toThrow('publicEnv: toString is not declared in defineEnv');
    expect(() => publicEnv(definition, env, ['__proto__' as never])).toThrow('publicEnv: __proto__ is not declared in defineEnv');
  });

  it('refuses a value that is not a string, a number or a boolean', () => {
    expect(() => publicEnv(definition, parse('staging'), ['LIMITS'])).toThrow('publicEnv: LIMITS is an object; only a string, a number or a boolean can be public');
    const odd = defineEnv({ RATE: custom(Number.NaN), LIST: custom(['a']) });
    expect(() => publicEnv(odd, odd.parse({}), ['RATE'])).toThrow('publicEnv: RATE is a number that JSON cannot write');
    expect(() => publicEnv(odd, odd.parse({}), ['LIST'])).toThrow('publicEnv: LIST is an array');
  });

  it('refuses a list that is not an array of names', () => {
    expect(() => publicEnv(definition, parse('staging'), 'API_URL' as never)).toThrow('publicEnv: pass the names of the public variables as an array');
  });
});

describe('one build, several environments', () => {
  // The whole recipe: the same handler, built once, answers `/config.json` with the values of the environment it runs in.
  const PUBLIC = ['API_URL', 'STAGE', 'BETA'] as const;
  const worker = withEnv(definition, (request, env) =>
    new URL(request.url).pathname === '/config.json'
      ? Response.json(publicEnv(definition, env, PUBLIC), { headers: { 'cache-control': 'no-store' } })
      : new Response('not found', { status: 404 }),
  );
  const vars = (stage: string, extra: object = {}) => ({ API_URL: `https://api.${stage}.example.com`, STAGE: stage, SESSION_SECRET: `secret-of-${stage}`, CACHE: kv, ...extra });

  it('answers each environment with its own public values and none of its secrets', async () => {
    const staging = await worker(new Request('https://staging.example.com/config.json'), vars('staging', { BETA: 'true' }), undefined);
    const production = await worker(new Request('https://example.com/config.json'), vars('production'), undefined);

    expect(await staging.json()).toEqual({ API_URL: 'https://api.staging.example.com', STAGE: 'staging', BETA: true });
    expect(staging.headers.get('cache-control')).toBe('no-store');
    const body = await production.text();
    expect(JSON.parse(body)).toEqual({ API_URL: 'https://api.production.example.com', STAGE: 'production', BETA: false });
    expect(body).not.toContain('secret-of-production');
  });
});
