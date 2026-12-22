import { describe, expect, it } from 'vitest';
import { createApp, createModule } from '@tupik/core';
import type { MiddlewareHandler } from '@tupik/core';
import { csrf, jwt, rateLimit } from '../index.js';

const SECRET = 'a-secret-of-at-least-32-characters!!';

/** Middlewares that predate problem+json, with the error each one answers to a plain POST. */
const CASES: [string, () => MiddlewareHandler<Record<string, unknown>>, number, string][] = [
  ['rateLimit', () => rateLimit({ windowMs: 1000, limit: 0, keyGenerator: () => 'one' }), 429, 'RATE_LIMITED'],
  ['rateLimit without a key', () => rateLimit({ windowMs: 1000, limit: 1, keyGenerator: () => undefined, onMissingKey: 'reject' }), 400, 'CLIENT_KEY_MISSING'],
  ['jwt', () => jwt({ secret: SECRET }), 401, 'UNAUTHORIZED'],
  ['csrf', () => csrf({ secret: SECRET }), 403, 'CSRF_INVALID'],
];

describe("middleware errors follow the app's errorFormat", () => {
  it.each(CASES)('%s', async (_name, middleware, status, code) => {
    const send = async (errorFormat: 'json' | 'problem'): Promise<Response> =>
      createApp({ errorFormat })
        .use(middleware())
        .register(createModule().post('/', { access: 'public', handler: () => 'ok' }))
        .fetch(new Request('http://localhost/', { method: 'POST' }));

    const json = await send('json');
    expect(json.status).toBe(status);
    expect(json.headers.get('content-type')).toBe('application/json; charset=utf-8');
    expect(await json.json()).toEqual({ code, message: expect.any(String) as string });

    const problem = await send('problem');
    expect(problem.status).toBe(status);
    expect(problem.headers.get('content-type')).toBe('application/problem+json; charset=utf-8');
    expect(problem.headers.get('retry-after')).toBe(json.headers.get('retry-after'));
    expect(await problem.json()).toEqual({
      type: 'https://tupik.org/problems/' + code.toLowerCase().replaceAll('_', '-'),
      title: expect.any(String) as string,
      status,
      code,
    });
  });
});
