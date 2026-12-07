import { defineEnv, number, secret, string } from '@tupik/env';
import { MemoryTtlStore } from '@tupik/middleware';
import { createWebhooksApp } from '../src/app.js';

const env = defineEnv({
  GITHUB_WEBHOOK_SECRET: secret({ minLength: 16 }),
  STRIPE_WEBHOOK_SECRET: secret({ minLength: 16 }),
  MERCHANT_KEY_HASH: string({ minLength: 64 }),
  PORT: number({ integer: true, default: 3000 }),
}).parse();

const app = createWebhooksApp({
  githubSecret: env.GITHUB_WEBHOOK_SECRET,
  stripeSecret: env.STRIPE_WEBHOOK_SECRET,
  store: new MemoryTtlStore(),
  findApiKey: (hash) => (hash === env.MERCHANT_KEY_HASH ? { hash, principal: { id: 'merchant-1' }, scopes: [] } : undefined),
  onEvent: (event) => console.log('webhook', event.source, event.type),
});

export default { fetch: (request: Request): Promise<Response> => app.fetch(request) };
