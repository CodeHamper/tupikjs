import { createTestApp } from '@tupik/testing';
import type { InjectResponse } from '@tupik/testing';
import { describe, expect, it } from 'vitest';
import { app } from '../src/app.js';

const t = createTestApp(app);
const asAna = { headers: { authorization: 'Bearer demo-ana' } };

/** Status and `code` of an RFC 9457 problem response. */
function problem(response: InjectResponse): { status: number; code: unknown } {
  expect(response.header('content-type')).toMatch(/^application\/problem\+json/);
  return { status: response.status, code: response.json<{ code?: unknown }>().code };
}

describe('minimal example', () => {
  it('answers the health check', async () => {
    expect((await t.get('/health')).body).toEqual({ ok: true });
  });

  it('lists and filters the catalog', async () => {
    expect((await t.get('/books')).json<unknown[]>()).toHaveLength(3);
    const byAuthor = await t.get('/books', { query: { author: 'Guimarães Rosa' } });
    expect(byAuthor.body).toEqual([{ id: 'b2', title: 'Grande Sertão: Veredas', author: 'Guimarães Rosa' }]);
  });

  it('answers a missing book with the declared error code', async () => {
    expect((await t.get('/books/b1')).status).toBe(200);
    expect(problem(await t.get('/books/nope'))).toEqual({ status: 404, code: 'BOOK_NOT_FOUND' });
  });

  it('rejects invalid input with 400', async () => {
    expect(problem(await t.get('/books/' + 'x'.repeat(30))).status).toBe(400);
  });

  it('requires a principal on /me', async () => {
    expect(problem(await t.get('/me'))).toEqual({ status: 401, code: 'UNAUTHORIZED' });
    expect(problem(await t.get('/me', { headers: { authorization: 'Bearer wrong' } })).status).toBe(401);
    expect((await t.get('/me', asAna)).body).toEqual({ id: 'ana', name: 'Ana' });
  });
});
