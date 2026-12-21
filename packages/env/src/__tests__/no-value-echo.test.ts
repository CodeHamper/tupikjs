import { inspect } from 'node:util';
import { describe, expect, it } from 'vitest';
import { defineEnv, EnvError } from '../index.js';
import { boolean, number, oneOf, secret, string, url } from '../index.js';
import type { StandardSchemaV1 } from '../standard-schema.js';

const TOKEN = 'tok-9f3c2a7e-VALUE';

/** Everything a caller can read from a failure, as one text. A test value must not be in it. */
function everyOutput(error: unknown): string {
  const parts: string[] = [];
  if (error instanceof Error) {
    parts.push(error.message, error.stack ?? '', error.name, String(error), inspect(error, { showHidden: true, depth: 5 }));
    parts.push(JSON.stringify(error), JSON.stringify(Object.getOwnPropertyNames(error)));
    const cause = (error as { cause?: unknown }).cause;
    parts.push(cause === undefined ? '' : inspect(cause));
    if (error instanceof EnvError) parts.push(JSON.stringify(error.issues), error.issues.map((issue) => `${issue.key}: ${issue.message}`).join('\n'));
  }
  return parts.join('\n');
}

/** A schema from another library: it quotes the rejected value in its message, as many validators do. */
const quoting = (vendor: string): StandardSchemaV1<unknown, number> => ({
  '~standard': {
    version: 1,
    vendor,
    validate: (value) => ({ issues: [{ message: `Expected number but received "${String(value)}"` }] }),
  },
});

describe('env errors never echo a received value', () => {
  it('replaces the message of a third-party schema, keeps the variable name and the vendor', () => {
    const env = defineEnv({ PORT: quoting('valibot') });
    const result = env.safeParse({ PORT: TOKEN });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.issues).toEqual([{ key: 'PORT', message: 'invalid value (schema "valibot"); the value is not shown' }]);
    expect(everyOutput(result.error)).not.toContain(TOKEN);
  });

  it('keeps the message of an own builder, which names no value, and still hides values everywhere', () => {
    const env = defineEnv({ PORT: number({ integer: true }), MODE: oneOf(['dev', 'prod']), URL: url(), FLAG: boolean(), KEY: secret({ minLength: 40 }) });
    const error = env.safeParse({ PORT: TOKEN, MODE: TOKEN, URL: TOKEN, FLAG: TOKEN, KEY: TOKEN }) as { ok: false; error: EnvError };
    expect(error.error.issues.map((issue) => issue.message)).toEqual(['must be a number', 'must be one of: dev, prod', 'must be a valid URL', 'must be true or false', 'must have at least 40 characters']);
    expect(everyOutput(error.error)).not.toContain(TOKEN);
  });

  it('keeps the value out of the thrown EnvError from parse()', () => {
    const env = defineEnv({ PORT: quoting('zod'), HOST: string({ pattern: /^[a-z]+$/ }) });
    let thrown: unknown;
    try {
      env.parse({ PORT: TOKEN, HOST: `${TOKEN}!` });
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(EnvError);
    expect((thrown as EnvError).message).toContain('PORT');
    expect((thrown as EnvError).message).toContain('HOST');
    expect(everyOutput(thrown)).not.toContain(TOKEN);
  });

  it('does not repeat the value when a schema throws with it in the error', () => {
    const throwing: StandardSchemaV1<unknown, number> = {
      '~standard': {
        version: 1,
        vendor: 'strict-lib',
        validate: () => {
          throw Object.assign(new Error(`bad input ${TOKEN}`), { cause: new Error(TOKEN), value: TOKEN });
        },
      },
    };
    const result = defineEnv({ PORT: throwing }).safeParse({ PORT: TOKEN });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.issues).toEqual([{ key: 'PORT', message: 'the schema threw (Error)' }]);
    expect(everyOutput(result.error)).not.toContain(TOKEN);
  });

  it('keeps the value out of a rejected asynchronous schema too', () => {
    const asynchronous: StandardSchemaV1<unknown, number> = {
      '~standard': {
        version: 1,
        vendor: 'async-lib',
        validate: async (value) => ({ issues: [{ message: `no ${String(value)}` }] }),
      },
    };
    const result = defineEnv({ PORT: asynchronous }).safeParse({ PORT: TOKEN });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(everyOutput(result.error)).not.toContain(TOKEN);
  });
});
