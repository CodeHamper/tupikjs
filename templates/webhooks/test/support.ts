// Test wiring, also loaded by `tupik audit` and `tupik fuzz` (see package.json).
import { createHmac } from 'node:crypto';
import { generateApiKey, MemoryTtlStore } from '@tupik/middleware';
import { createTestApp } from '@tupik/testing';
import { createWebhooksApp } from '../src/app.js';
import type { WebhookEvent } from '../src/app.js';

export const SECRETS = { github: 'github-test-secret', stripe: 'stripe-test-secret' } as const;

export const merchantKey = await generateApiKey('tpk_');
export const events: WebhookEvent[] = [];

export const app = createWebhooksApp({
  githubSecret: SECRETS.github,
  stripeSecret: SECRETS.stripe,
  store: new MemoryTtlStore(),
  findApiKey: (hash) => (hash === merchantKey.hash ? { hash, principal: { id: 'merchant-1' }, scopes: [] } : undefined),
  onEvent: (event) => {
    events.push(event);
  },
});
export default app;

export const t = createTestApp(app);

export function hmacHex(secret: string, payload: string): string {
  return createHmac('sha256', secret).update(payload).digest('hex');
}

/** Headers GitHub sends with a delivery. */
export function githubHeaders(body: string, deliveryId: string, secret: string = SECRETS.github): Record<string, string> {
  return {
    'content-type': 'application/json',
    'x-github-event': 'push',
    'x-github-delivery': deliveryId,
    'x-hub-signature-256': 'sha256=' + hmacHex(secret, body),
  };
}

/** Headers Stripe sends: `t=<unix seconds>,v1=<hmac of "t.body">`. */
export function stripeHeaders(body: string, sentAt: Date = new Date()): Record<string, string> {
  const t = Math.floor(sentAt.getTime() / 1000);
  return { 'content-type': 'application/json', 'stripe-signature': `t=${t},v1=${hmacHex(SECRETS.stripe, `${t}.${body}`)}` };
}
