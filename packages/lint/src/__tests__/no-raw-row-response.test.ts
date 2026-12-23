import { describe, expect, it } from 'vitest';
import { findings, route } from './helpers.js';

const RULE = 'tupik/no-raw-row-response';
const flagged = (source: string): number => findings(RULE, source).length;

describe('tupik/no-raw-row-response', () => {
  const positives: ReadonlyArray<readonly [string, string]> = [
    ['returned D1 row', route(`async (ctx) => { const row = await ctx.env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(ctx.params.id).first(); return row; }`)],
    ['ctx.json of D1 results', route(`async (ctx) => { const rows = await ctx.env.DB.prepare('select * from users').all(); return ctx.json(rows.results); }`, '', 'get', '/')],
    ['expression body Drizzle select()', route(`(ctx) => db.select().from(users)`, '', 'get', '/')],
    ['Prisma findUnique without select', route(`async (ctx) => { const user = await prisma.user.findUnique({ where: { id: ctx.params.id } }); return ctx.json(user); }`)],
    ['returning()', route(`async (ctx) => db.insert(users).values(ctx.body).returning()`, '', 'post', '/')],
    ['findById', route(`async (ctx) => { const doc = await User.findById(ctx.params.id); return doc; }`)],
    ['sql template with *', route('async (ctx) => { const [row] = []; return sql`SELECT * FROM users`; }', '', 'get', '/')],
  ];

  it.each(positives)('flags %s', (_name, source) => {
    expect(flagged(source)).toBe(1);
  });

  it('teaches the fix in the message', () => {
    expect(findings(RULE, positives[0]?.[1] ?? '')[0]?.message).toMatch(/schema\.response/);
  });

  const ROW = `const row = await prisma.user.findUnique({ where: { id: ctx.params.id } });`;
  const handBuilt: ReadonlyArray<readonly [string, string]> = [
    ['Response.json', 'Response.json(row)'],
    ['new Response', 'new Response(JSON.stringify(row))'],
    ['ctx.text', 'ctx.text(JSON.stringify(row))'],
    ['ctx.html', 'ctx.html(JSON.stringify(row))'],
  ];

  it.each(handBuilt)('flags %s of a row, also with a response schema: the shaper does not run there', (_name, expression) => {
    for (const options of ['', 'schema: { response: { 200: User } },']) {
      const found = findings(RULE, route(`async (ctx) => { ${ROW} return ${expression}; }`, options));
      expect(found).toHaveLength(1);
      expect(found[0]?.message).toMatch(/hand-built response/);
    }
  });

  it('flags an expression body that sends the query', () => {
    expect(flagged(route(`async (ctx) => Response.json(await db.select().from(users))`, '', 'get', '/'))).toBe(1);
    expect(flagged(route(`async (ctx) => ctx.json(await db.select().from(users))`, '', 'get', '/'))).toBe(1);
  });

  const negatives: ReadonlyArray<readonly [string, string]> = [
    ['mapped object', route(`async (ctx) => { const row = await db.select().from(users).get(); return { id: row.id, name: row.name }; }`)],
    ['selected columns (Drizzle)', route(`(ctx) => db.select({ id: users.id, name: users.name }).from(users)`, '', 'get', '/')],
    ['explicit SQL columns', route(`async (ctx) => ctx.env.DB.prepare('SELECT id, name FROM users WHERE id = ?').bind(ctx.params.id).first()`)],
    ['Prisma select', route(`(ctx) => prisma.user.findMany({ select: { id: true } })`, '', 'get', '/')],
    ['Drizzle relational columns', route(`(ctx) => db.query.users.findFirst({ columns: { id: true } })`)],
    ['declared response schema', route(`(ctx) => db.select().from(users)`, `schema: { response: { 200: UserList } },`, 'get', '/')],
    ['schema from a variable is not known statically', route(`(ctx) => db.select().from(users)`, `schema: listSchema,`, 'get', '/')],
    ['rows mapped in a callback', route(`async (ctx) => { const rows = await db.select().from(users); return rows.map((r) => { return r; }); }`, '', 'get', '/')],
    ['Drizzle update(table) without returning', route(`async (ctx) => db.update(users).set({ name: 'x' }).where(eq(users.id, 1))`, '', 'put')],
    ['hand-built response of mapped fields', route(`async (ctx) => { ${ROW} return new Response(JSON.stringify({ id: row.id })); }`)],
    ['hand-built response of picked columns', route(`async (ctx) => Response.json(await prisma.user.findMany({ select: { id: true } }))`, '', 'get', '/')],
    ['plain text', route(`async (ctx) => { ${ROW} return ctx.text(row.name); }`)],
    ['new Response without a body', route(`async (ctx) => { ${ROW} return new Response(null, { status: 204 }); }`)],
    ['ctx.json with a response schema', route(`async (ctx) => { ${ROW} return ctx.json(row); }`, 'schema: { response: { 200: User } },')],
    ['raw row outside a handler', `async function load() { const row = await db.select().from(users).get(); return row; }`],
  ];

  it.each(negatives)('does not flag %s', (_name, source) => {
    expect(flagged(source)).toBe(0);
  });
});
