import { describe, expect, it } from 'vitest';
import { merchantKey, t } from './support.js';

const refund = { orderId: 'ord_1', amountCents: 1500 };
const asMerchant = (key: string): { headers: Record<string, string> } => ({
  headers: { authorization: `Bearer ${merchantKey.key}`, 'idempotency-key': key },
});

describe('POST /refunds with Idempotency-Key', () => {
  it('replays the first response for a retried key', async () => {
    const first = await t.post('/refunds', refund, asMerchant('k-1'));
    const retry = await t.post('/refunds', refund, asMerchant('k-1'));
    expect(first.status).toBe(201);
    expect(retry.body).toEqual(first.body);
    expect(retry.header('idempotent-replayed')).toBe('true');
  });

  it('refuses the same key with another body', async () => {
    await t.post('/refunds', refund, asMerchant('k-2'));
    const reused = await t.post('/refunds', { ...refund, amountCents: 9900 }, asMerchant('k-2'));
    expect(reused.status).toBe(422);
    expect(reused.json<{ code: string }>().code).toBe('IDEMPOTENCY_KEY_REUSED');
  });

  it('needs an API key and an Idempotency-Key', async () => {
    expect((await t.post('/refunds', refund, { headers: { 'idempotency-key': 'k-3' } })).status).toBe(401);
    const noKey = await t.post('/refunds', refund, { headers: { authorization: `Bearer ${merchantKey.key}` } });
    expect(noKey.json<{ code: string }>().code).toBe('IDEMPOTENCY_KEY_REQUIRED');
  });
});
