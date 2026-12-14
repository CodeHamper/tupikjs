import { createApp, createModule } from '@tupik/core';
import { honoAuthenticate, toHono } from '@tupik/hono';
import * as s from '@tupik/schema/builders';
import { Hono } from 'hono';
import type { Context } from 'hono';

export interface User {
  id: string;
  name: string;
}

declare module '@tupik/core' {
  interface TupikRegister {
    principal: User;
  }
}

type LegacyEnv = { Variables: { user: User | undefined } };

/** The legacy app's data: who each demo bearer token signs in, and each user's invoices. */
const USERS_BY_BEARER: Readonly<Record<string, User>> = {
  'demo-ana': { id: 'ana', name: 'Ana' },
  'demo-bia': { id: 'bia', name: 'Bia' },
};
const INVOICES = [
  { id: 'inv-1', ownerId: 'ana', totalCents: 12_000 },
  { id: 'inv-2', ownerId: 'bia', totalCents: 4_500 },
] as const satisfies readonly { id: string; ownerId: string; totalCents: number }[];

const Invoice = s.object({ id: s.string(), totalCents: s.number() });

// The route moved to Tupik: `owner` turns someone else's invoice into a 404 (BOLA).
const invoices = createModule('/invoices').get('/:id', {
  access: { owner: (ctx) => INVOICES.find((invoice) => invoice.id === ctx.params.id)?.ownerId },
  schema: { params: s.object({ id: s.string({ max: 32 }) }), response: { 200: Invoice } },
  handler: (ctx) => INVOICES.find((invoice) => invoice.id === ctx.params.id),
});

/** The Tupik app: `tupik audit` and `tupik fuzz` load it from this module. */
export const app = createApp({ authenticate: honoAuthenticate((c: Context<LegacyEnv>) => c.get('user')) }).register(invoices);

export const hono = new Hono<LegacyEnv>();

// Legacy auth middleware: runs for Hono and Tupik routes alike, so the user is resolved once.
hono.use('/api/*', async (c, next) => {
  const token = c.req.header('authorization')?.replace(/^Bearer /, '');
  c.set('user', token === undefined ? undefined : USERS_BY_BEARER[token]);
  await next();
  c.header('x-served-by', 'hono');
});

hono.route('/api', toHono(app, { fallthrough: true }));

// Not migrated yet: Tupik has no `/reports`, so the request falls through to this handler.
hono.get('/api/reports', (c) => c.json({ legacy: true, user: c.get('user')?.id ?? null }));
