import { describe, expect, it } from 'vitest';
import { hono } from '../src/app.js';

const BEARERS = { ana: 'demo-ana', bia: 'demo-bia' } as const;

function get(path: string, as?: keyof typeof BEARERS): Promise<Response> {
  const headers: Record<string, string> = as === undefined ? {} : { authorization: `Bearer ${BEARERS[as]}` };
  return Promise.resolve(hono.request(path, { headers }));
}

describe('Tupik module inside Hono', () => {
  it('serves the migrated route with the user Hono resolved', async () => {
    const res = await get('/api/invoices/inv-1', 'ana');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ id: 'inv-1', totalCents: 12_000 });
  });

  it('keeps the Tupik access rules: 401 anonymous, 404 for another user', async () => {
    expect((await get('/api/invoices/inv-1')).status).toBe(401);
    expect((await get('/api/invoices/inv-1', 'bia')).status).toBe(404);
  });

  it('falls through to Hono for routes Tupik does not have', async () => {
    const res = await get('/api/reports', 'bia');
    expect(await res.json()).toEqual({ legacy: true, user: 'bia' });
  });

  it('runs the Hono middleware around Tupik responses', async () => {
    expect((await get('/api/invoices/inv-1', 'ana')).headers.get('x-served-by')).toBe('hono');
  });
});
