/**
 * Prototype behind docs/rfcs/route-needs.md: a route states which services its handler uses. Nothing here is part of
 * the package. It checks that the proposed behaviour is possible on the public API, without a change to the engine.
 */
import { describe, expect, it } from 'vitest';
import { createApp, createModule, inspectRoutes } from '../index.js';
import type { TupikContext } from '../index.js';

interface Services extends Record<string, unknown> {
  db: { find(id: string): string };
  mailer: { send(to: string): void };
}
type Context = TupikContext<Services, { params: Record<string, string> }>;
type Narrowed<TNeeds extends keyof Services> = Omit<Context, 'deps'> & { readonly deps: Pick<Services, TNeeds> };

/** Route options for a handler that gets only the services in `names`. */
function needs<TNeeds extends keyof Services & string, TResult>(names: readonly TNeeds[], handler: (ctx: Narrowed<TNeeds>) => TResult) {
  return {
    tags: names.map((name) => `needs:${name}`),
    handler: async (ctx: Context): Promise<Awaited<TResult>> => {
      const all = ctx.deps;
      const given: Partial<Services> = {};
      for (const name of names) {
        if (!(name in all)) throw new Error(`needs '${name}', which createApp({ services }) does not have`);
        given[name] = all[name];
      }
      ctx.deps = given as Services;
      try {
        return await handler(ctx);
      } finally {
        // Middleware that continues after `next()` and `onSend` hooks still see every service.
        ctx.deps = all;
      }
    },
  };
}

const services: Services = { db: { find: (id) => `note ${id}` }, mailer: { send: () => undefined } };

function run(options: ReturnType<typeof needs<keyof Services & string, unknown>>, given: Services = services) {
  const seen: string[][] = [];
  const module = createModule<Services>('/notes')
    .use(async (ctx, next) => {
      const response = await next();
      seen.push(Object.keys(ctx.deps));
      return response;
    })
    .get('/:id', { access: 'public', tags: options.tags, handler: async (ctx) => Response.json(await options.handler(ctx as unknown as Context)) });
  const app = createApp({ services: given }).register(module);
  return { app, seen, get: () => app.fetch(new Request('http://t.local/notes/1')) };
}

describe('prototype: needs per route', () => {
  it('hands the handler only what it declared, and the middleware everything', async () => {
    const { app, seen, get } = run(needs(['db'], (ctx) => ({ note: ctx.deps.db.find('1'), given: Object.keys(ctx.deps) })));
    expect(await (await get()).json()).toEqual({ note: 'note 1', given: ['db'] });
    expect(seen).toEqual([['db', 'mailer']]);
    expect([...(inspectRoutes(app)[0]?.meta.tags ?? [])]).toEqual(['needs:db']);
  });

  it('an undeclared service is a type error, and absent at run time when the types are bypassed', async () => {
    // @ts-expect-error `mailer` is not in the list
    const { get } = run(needs(['db'], (ctx) => ({ mailer: typeof ctx.deps.mailer })));
    expect(await (await get()).json()).toEqual({ mailer: 'undefined' });
  });

  it('a declared service the app does not have fails, and the services come back after a throw', async () => {
    const { get, seen } = run(needs(['mailer'], () => ({})), { db: services.db } as Services);
    expect((await get()).status).toBe(500);
    expect(seen).toEqual([]);
  });
});
