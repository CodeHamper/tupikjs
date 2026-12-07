import { beforeEach, describe, expect, it } from 'vitest';
import { events, githubHeaders, stripeHeaders, t } from './support.js';

beforeEach(() => {
  events.length = 0;
});

describe('GitHub webhook', () => {
  const body = JSON.stringify({ ref: 'refs/heads/main' });

  it('accepts a valid signature', async () => {
    const res = await t.post('/webhooks/github', body, { headers: githubHeaders(body, 'gh-1') });
    expect(res.status).toBe(200);
    expect(events).toEqual([{ source: 'github', type: 'push', deliveryId: 'gh-1' }]);
  });

  it('refuses a body signed with another secret, or changed after signing', async () => {
    const forged = await t.post('/webhooks/github', body, { headers: githubHeaders(body, 'gh-2', 'not-the-secret') });
    const tampered = await t.post('/webhooks/github', body.replace('main', 'prod'), { headers: githubHeaders(body, 'gh-3') });
    expect([forged.status, tampered.status]).toEqual([401, 401]);
    expect(forged.json<{ code: string }>().code).toBe('WEBHOOK_SIGNATURE_INVALID');
    expect(events).toEqual([]);
  });

  it('runs a duplicate delivery once', async () => {
    await t.post('/webhooks/github', body, { headers: githubHeaders(body, 'gh-4') });
    const again = await t.post('/webhooks/github', body, { headers: githubHeaders(body, 'gh-4') });
    expect(again.body).toEqual({ duplicate: true });
    expect(events).toHaveLength(1);
  });
});

describe('Stripe webhook', () => {
  const event = (id: string): string => JSON.stringify({ id, type: 'charge.refunded' });

  it('accepts a fresh, valid signature', async () => {
    const res = await t.post('/webhooks/stripe', event('evt_1'), { headers: stripeHeaders(event('evt_1')) });
    expect(res.status).toBe(200);
    expect(events).toEqual([{ source: 'stripe', type: 'charge.refunded', deliveryId: 'evt_1' }]);
  });

  it('refuses a replay of an old, correctly signed request', async () => {
    const tenMinutesAgo = new Date(Date.now() - 10 * 60_000);
    const res = await t.post('/webhooks/stripe', event('evt_2'), { headers: stripeHeaders(event('evt_2'), tenMinutesAgo) });
    expect(res.status).toBe(401);
    expect(events).toEqual([]);
  });

  it('runs a retried event once', async () => {
    await t.post('/webhooks/stripe', event('evt_3'), { headers: stripeHeaders(event('evt_3')) });
    const retry = await t.post('/webhooks/stripe', event('evt_3'), { headers: stripeHeaders(event('evt_3')) });
    expect(retry.body).toEqual({ duplicate: true });
    expect(events).toHaveLength(1);
  });
});
