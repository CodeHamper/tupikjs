import { describe, expect, it } from 'vitest';
import { findings, route } from './helpers.js';

const RULE = 'tupik/no-unscoped-lookup';
const flagged = (source: string): number => findings(RULE, source).length;

describe('tupik/no-unscoped-lookup', () => {
  const positives: ReadonlyArray<readonly [string, string]> = [
    ['Drizzle eq on ctx.params', route(`async (ctx) => ctx.deps.db.select().from(items).where(eq(items.id, ctx.params.id))`)],
    ['D1 prepare().bind()', route(`async (ctx) => ctx.env.DB.prepare('SELECT * FROM items WHERE id = ?').bind(ctx.params.id).first()`)],
    ['Prisma findUnique with shorthand', route(`async ({ params, deps }) => { const { id } = params; return deps.prisma.item.findUnique({ where: { id } }); }`)],
    ['bracket access and a local copy', route(`async (c) => { const itemId = Number(c.params['id']); return db.query.items.findFirst({ where: eq(items.id, itemId) }); }`)],
    ['destructured params in the signature', route(`async ({ params: { id } }) => prisma.item.delete({ where: { id } })`, '', 'delete')],
    ['pg query', route(`async (ctx) => pool.query('SELECT name FROM items WHERE id = $1', [ctx.params.id])`)],
    ['sql template', route('async (ctx) => db.execute(sql`SELECT * FROM items WHERE id = ${ctx.params.id}`)')],
    ['param named userId is not a scope', route(`async (ctx) => db.select().from(users).where(eq(users.id, ctx.params.userId))`, '', 'get', '/:userId')],
    ['.route() form', `m.route('GET', '/:id', { handler: (ctx) => db.select().from(t).where(eq(t.id, ctx.params.id)) });`],
    ['method handler', `m.get('/:id', { async handler(ctx) { return prisma.doc.findFirst({ where: { id: ctx.params.id } }); } });`],
  ];

  it.each(positives)('flags %s', (_name, source) => {
    expect(flagged(source)).toBe(1);
  });

  it('teaches the fix in the message', () => {
    const [finding] = findings(RULE, positives[0]?.[1] ?? '');
    expect(finding?.message).toMatch(/BOLA/);
    expect(finding?.message).toMatch(/access: \{ owner/);
  });

  const negatives: ReadonlyArray<readonly [string, string]> = [
    ['owner in the same where', route(`async (ctx) => db.select().from(t).where(and(eq(t.id, ctx.params.id), eq(t.ownerId, ctx.principal.id)))`)],
    ['owner column in the SQL', route(`async (ctx) => ctx.env.DB.prepare('SELECT * FROM t WHERE id = ? AND owner_id = ?').bind(ctx.params.id, ctx.principal.id).first()`)],
    ['tenant in Prisma where', route(`async (ctx) => prisma.doc.findFirst({ where: { id: ctx.params.id, tenantId: ctx.principal.tenantId } })`)],
    ['route access.owner', route(`async (ctx) => db.select().from(t).where(eq(t.id, ctx.params.id))`, `access: { owner: (ctx) => ctx.deps.ownerOf(ctx.params.id) },`)],
    [
      'module access({ owner }) through a variable',
      `const docs = createModule('/docs').access({ owner: (ctx) => owners.get(ctx.params.id) });
       docs.get('/:id', { handler: (ctx) => db.select().from(t).where(eq(t.id, ctx.params.id)) });`,
    ],
    [
      'shared access object',
      `const ownerOnly = { owner: (ctx) => load(ctx.params.id) };
       m.get('/:id', { access: ownerOnly, handler: (ctx) => db.select().from(t).where(eq(t.id, ctx.params.id)) });`,
    ],
    ['manual principal check in the handler', route(`async (ctx) => { const row = await db.select().from(t).where(eq(t.id, ctx.params.id)).get(); if (row.ownerId !== ctx.principal.id) return ctx.status(404).json({}); return { id: row.id }; }`)],
    ['no param in the lookup', route(`async (ctx) => db.select().from(t).where(eq(t.slug, ctx.query.slug))`, '', 'get', '/')],
    ['not a route handler', `async function load(params) { return db.select().from(t).where(eq(t.id, params.id)); }`],
    ['param only in a non-lookup call', route(`(ctx) => ({ id: String(ctx.params.id) })`)],
  ];

  it.each(negatives)('does not flag %s', (_name, source) => {
    expect(flagged(source)).toBe(0);
  });
});
