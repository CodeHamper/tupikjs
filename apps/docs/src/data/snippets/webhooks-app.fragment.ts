import { createApp, createModule } from '@tupik/core';
import { D1TtlStore, idempotency, rateLimit, webhookSignature } from '@tupik/middleware';
import { z } from 'zod';
import { auth, payments } from './services';

// «run D1TtlStore.schema() once as a migration|rode D1TtlStore.schema() uma vez como migration»
const seen = new D1TtlStore({ database: (env) => (env as Env).DB });

const Event = z.object({ id: z.string(), type: z.string(), data: z.unknown() });

const webhooks = createModule('/webhooks')
  .use(
    webhookSignature({
      preset: 'stripe', // «stripe-signature: t=...,v1=..., 300 s window|stripe-signature: t=...,v1=..., janela de 300 s»
      secret: STRIPE_WEBHOOK_SECRET,
      store: seen, // «a repeated event id answers 200 { duplicate: true }|um id de evento repetido responde 200 { duplicate: true }»
    }),
  )
  .post('/stripe', {
    // «no user here: the signature is the authentication|não há usuário aqui: a assinatura é a autenticação»
    access: 'public',
    schema: { body: Event },
    handler: async (ctx) => {
      if (ctx.body.type === 'checkout.session.completed') await payments.markPaid(ctx.body.id, ctx.body.data);
      return { received: true };
    },
  });

const api = createModule('/payments')
  .use(rateLimit({ windowMs: 60_000, limit: 30, trust: 'cloudflare' }))
  .use(
    idempotency({
      store: seen,
      required: true, // «no Idempotency-Key: 400|sem Idempotency-Key: 400»
      principal: async (ctx) => (await ctx.getPrincipal())?.id, // «the user, not a header|o usuário, não um header»
    }),
  )
  .post('/', {
    access: 'authenticated',
    schema: { body: z.object({ amount: z.number().int().positive() }) },
    handler: async (ctx) => ctx.status(201).json(await payments.create(ctx.principal.id, ctx.body.amount)),
  });

export default createApp({ authenticate: (ctx) => auth.userFromRequest(ctx.req) }).register(webhooks).register(api);
