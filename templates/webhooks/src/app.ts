import { createApp, createModule } from '@tupik/core';
import type { TupikContext } from '@tupik/core';
import { apiKey, idempotency, rateLimit, webhookSignature } from '@tupik/middleware';
import type { ApiKeyRecord, TtlStore } from '@tupik/middleware';
import * as s from '@tupik/schema/builders';

export interface Merchant {
  id: string;
}

declare module '@tupik/core' {
  interface TupikRegister {
    principal: Merchant;
  }
}

export interface WebhookEvent {
  source: 'github' | 'stripe';
  type: string;
  deliveryId: string;
}

export interface WebhooksConfig {
  githubSecret: string;
  stripeSecret: string;
  /** Delivery ids and idempotent responses: `MemoryTtlStore` on one instance, `D1TtlStore` on Workers. */
  store: TtlStore;
  /** Finds a merchant API key by its SHA-256 (see `generateApiKey`). */
  findApiKey: (hash: string) => ApiKeyRecord<Merchant> | undefined;
  /** Where verified events go (a queue, a table...). */
  onEvent: (event: WebhookEvent) => void | Promise<void>;
}

const GithubHeaders = s.object({ 'x-github-event': s.string({ max: 64 }), 'x-github-delivery': s.string({ max: 64 }) });
const StripeEvent = s.object({ id: s.string({ max: 255 }), type: s.string({ max: 255 }) });
const RefundRequest = s.object({ orderId: s.string({ max: 64 }), amountCents: s.number({ int: true, min: 1, max: Number.MAX_SAFE_INTEGER }) });

export function createWebhooksApp(config: WebhooksConfig) {
  const github = createModule('/webhooks/github', { access: 'public' })
    // GitHub sends no timestamp: replays are caught by the delivery id (`x-github-delivery`) in `store`.
    .use(webhookSignature({ preset: 'github', secret: config.githubSecret, store: config.store }))
    .post('/', {
      schema: { headers: GithubHeaders },
      handler: async (ctx) => {
        await config.onEvent({ source: 'github', type: ctx.headers['x-github-event'], deliveryId: ctx.headers['x-github-delivery'] });
        return { received: true };
      },
    });

  const stripe = createModule('/webhooks/stripe', { access: 'public' })
    // Stripe signs `t=<timestamp>`: older than 5 minutes is refused; the event id dedups retries.
    .use(webhookSignature({ preset: 'stripe', secret: config.stripeSecret, store: config.store }))
    .post('/', {
      schema: { body: StripeEvent },
      handler: async (ctx) => {
        await config.onEvent({ source: 'stripe', type: ctx.body.type, deliveryId: ctx.body.id });
        return { received: true };
      },
    });

  const keys = apiKey<Merchant>({ prefix: 'tpk_', lookup: config.findApiKey });
  // `getPrincipal()` runs `authenticate` (once per request) from middleware, so the limiter and the idempotency
  // keys are per merchant although `access` comes after them.
  const merchantId = async (ctx: TupikContext): Promise<string | undefined> => (await ctx.getPrincipal())?.id;
  let refundCount = 0;

  const refunds = createModule('/refunds', { access: 'authenticated' })
    .use(keys)
    .use(rateLimit({ windowMs: 60_000, limit: 30, keyGenerator: merchantId }))
    .use(idempotency({ store: config.store, principal: merchantId, required: true }))
    .post('/', {
      schema: { body: RefundRequest },
      handler: (ctx) => {
        refundCount += 1;
        return ctx.status(201).json({ id: `re_${refundCount}`, merchantId: ctx.principal.id, ...ctx.body });
      },
    });

  // Only `/refunds` needs a principal, and `keys` (its first middleware) already verified the API key there.
  return createApp({ authenticate: (ctx) => keys.get(ctx).principal }).register(github, stripe, refunds);
}
