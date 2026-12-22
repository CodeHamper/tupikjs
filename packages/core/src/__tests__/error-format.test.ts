import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.js';
import type { AppOptions } from '../app.js';
import { defineErrors } from '../catalog.js';
import { HttpError } from '../errors.js';
import { createModule } from '../module.js';
import type { StandardSchemaV1 } from '../types.js';

const refuse: StandardSchemaV1 = {
  '~standard': { version: 1, vendor: 'test', validate: () => ({ issues: [{ message: 'nope', path: ['a'] }] }) },
};
const catalog = defineErrors({ NOT_VERIFIED: { status: 403, title: 'E-mail not verified' } });

function build(options: AppOptions = {}) {
  return createApp({ bodyLimit: 32, authenticate: () => null, ...options }).register(
    createModule()
      .get('/ok', { access: 'public', handler: () => ({ ok: true }) })
      .get('/id/:id', { access: 'public', handler: () => ({ ok: true }) })
      .get('/private', { access: 'authenticated', handler: () => ({ ok: true }) })
      .get('/invalid', { access: 'public', schema: { query: refuse }, handler: () => ({ ok: true }) })
      .post('/body', { access: 'public', schema: { body: refuse }, handler: () => ({ ok: true }) })
      .get('/fail', { access: 'public', errors: [catalog.NOT_VERIFIED], handler: (ctx) => ctx.fail('NOT_VERIFIED') })
      .get('/teapot', {
        access: 'public',
        handler: () => {
          throw new HttpError('Short and stout', { status: 418, code: 'TEAPOT', details: { size: 'small' }, headers: { 'x-pot': '1' } });
        },
      })
      .get('/bug', {
        access: 'public',
        handler: () => {
          throw new Error('boom');
        },
      }),
  );
}

const get = (path: string, method = 'GET'): Request => new Request('http://localhost' + path, { method });
const post = (body: string, type = 'application/json'): Request =>
  new Request('http://localhost/body', { method: 'POST', body, headers: { 'content-type': type } });

/** Every error the engine answers by itself. `legacy`: `{ code, message }` unless `errorFormat: 'problem'`. */
const ERRORS: { name: string; request: () => Request; status: number; code: string; legacy: boolean }[] = [
  { name: 'unknown route', request: () => get('/none'), status: 404, code: 'NOT_FOUND', legacy: true },
  { name: 'other method', request: () => get('/ok', 'DELETE'), status: 405, code: 'METHOD_NOT_ALLOWED', legacy: true },
  { name: 'malformed parameter', request: () => get('/id/%E0%A4%A'), status: 400, code: 'INVALID_PARAM', legacy: true },
  { name: 'body limit', request: () => post('"' + 'x'.repeat(64) + '"'), status: 413, code: 'PAYLOAD_TOO_LARGE', legacy: true },
  { name: 'media type', request: () => post('a', 'text/plain'), status: 415, code: 'UNSUPPORTED_MEDIA_TYPE', legacy: true },
  { name: 'invalid JSON', request: () => post('{'), status: 400, code: 'INVALID_BODY', legacy: true },
  { name: 'HttpError', request: () => get('/teapot'), status: 418, code: 'TEAPOT', legacy: true },
  { name: 'bug', request: () => get('/bug'), status: 500, code: 'INTERNAL_ERROR', legacy: true },
  { name: 'query schema', request: () => get('/invalid'), status: 400, code: 'VALIDATION_ERROR', legacy: false },
  { name: 'body schema', request: () => post('{}'), status: 400, code: 'VALIDATION_ERROR', legacy: false },
  { name: 'no principal', request: () => get('/private'), status: 401, code: 'UNAUTHORIZED', legacy: false },
  { name: 'ctx.fail', request: () => get('/fail'), status: 403, code: 'NOT_VERIFIED', legacy: false },
];

describe('errors answered by the engine', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each(ERRORS)('default: $name carries its code', async ({ request, status, code, legacy }) => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const response = await build().fetch(request());
    expect(response.status).toBe(status);
    expect(response.headers.get('content-type')).toBe(`application/${legacy ? 'json' : 'problem+json'}; charset=utf-8`);
    const body = (await response.json()) as Record<string, unknown>;
    expect(body['code']).toBe(code);
    if (legacy) expect(Object.keys(body).filter((key) => key !== 'details')).toEqual(['code', 'message']);
  });

  it.each(ERRORS)("errorFormat: 'problem': $name is an RFC 9457 problem", async ({ request, status, code }) => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const response = await build({ errorFormat: 'problem' }).fetch(request());
    expect(response.status).toBe(status);
    expect(response.headers.get('content-type')).toBe('application/problem+json; charset=utf-8');
    const body = (await response.json()) as Record<string, unknown>;
    expect(body).toMatchObject({ status, code, title: expect.any(String) as string });
    expect(body).not.toHaveProperty('message');
  });

  it("errorFormat: 'problem' keeps details and headers, and hides a bug's message", async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const app = build({ errorFormat: 'problem' });
    const teapot = await app.fetch(get('/teapot'));
    expect(teapot.headers.get('x-pot')).toBe('1');
    expect(await teapot.json()).toEqual({ status: 418, title: 'Short and stout', code: 'TEAPOT', details: { size: 'small' } });
    expect((await app.fetch(get('/ok', 'DELETE'))).headers.get('allow')).toBe('GET, HEAD, OPTIONS');
    expect(await (await app.fetch(get('/bug'))).json()).toEqual({ status: 500, title: 'Internal Server Error', code: 'INTERNAL_ERROR' });
  });

  it('points the validation problem at tupik.org', async () => {
    const body: unknown = await (await build().fetch(get('/invalid'))).json();
    expect(body).toEqual({
      type: 'https://tupik.org/problems/validation-error',
      title: 'Validation failed',
      status: 400,
      code: 'VALIDATION_ERROR',
      detail: 'The request contains 1 validation issue(s).',
      errors: [{ pointer: '/query/a', message: 'nope' }],
    });
  });

  it('marks the app and the context for drivers and middleware', async () => {
    const mark = Symbol.for('tupik.problemErrors');
    const seen: unknown[] = [];
    for (const app of [build(), build({ errorFormat: 'problem' })]) {
      app.use(async (ctx, next) => {
        seen.push((ctx as unknown as Record<symbol, unknown>)[mark] === true);
        return next();
      });
      await app.fetch(get('/ok'));
      seen.push((app as unknown as Record<symbol, unknown>)[mark]);
    }
    expect(seen).toEqual([false, false, true, true]);
  });
});
