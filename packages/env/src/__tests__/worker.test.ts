import { describe, expect, it } from 'vitest';
import { binding, defineEnv, secret, withEnv } from '../index.js';

const definition = defineEnv({ JWT_SECRET: secret({ minLength: 8 }), DB: binding.d1() });
const db = { prepare: () => ({}), batch: async () => [] };

describe('withEnv (Workers)', () => {
  it('validates once per env object and hands the typed env to the handler', async () => {
    let validations = 0;
    const counted = defineEnv({
      DB: {
        '~standard': {
          version: 1,
          vendor: 'count',
          validate: (value: unknown) => {
            validations += 1;
            return { value: value as typeof db };
          },
        },
      },
    });
    const fetch = withEnv(counted, (_request, env) => Response.json({ same: env.DB === db }));
    const raw = { DB: db };
    for (let index = 0; index < 3; index += 1) {
      expect(await (await fetch(new Request('https://x.test/'), raw, {})).json()).toEqual({ same: true });
    }
    expect(validations).toBe(1);
  });

  it('answers a generic 500 and logs the problems once when the env is invalid', async () => {
    const logs: string[] = [];
    let called = 0;
    const fetch = withEnv(
      definition,
      () => {
        called += 1;
        return new Response('ok');
      },
      { log: (message) => logs.push(message) },
    );
    const raw = { JWT_SECRET: 'tiny' };
    for (let index = 0; index < 2; index += 1) {
      const response = await fetch(new Request('https://x.test/'), raw, {});
      expect(response.status).toBe(500);
      expect(response.headers.get('content-type')).toBe('application/problem+json');
      const body = await response.text();
      expect(body).not.toContain('JWT_SECRET');
      expect(JSON.parse(body)).toEqual({ type: 'about:blank', title: 'Internal Server Error', status: 500 });
    }
    expect(called).toBe(0);
    expect(logs).toHaveLength(1);
    expect(logs[0]).toContain('JWT_SECRET: must have at least 8 characters');
    expect(logs[0]).toContain('DB: missing D1 database binding');
    expect(logs[0]).not.toContain('tiny');
  });

  it('logs with console.error by default', async () => {
    const original = console.error;
    const seen: unknown[] = [];
    console.error = (...args: unknown[]) => seen.push(args.join(' '));
    try {
      await withEnv(definition, () => new Response('ok'))(new Request('https://x.test/'), undefined, {});
    } finally {
      console.error = original;
    }
    expect(String(seen[0])).toMatch(/^\[tupik\] Invalid environment/);
  });
});
