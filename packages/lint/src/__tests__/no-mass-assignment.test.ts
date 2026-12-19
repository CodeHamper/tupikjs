import { describe, expect, it } from 'vitest';
import { findings, route } from './helpers.js';

const RULE = 'tupik/no-mass-assignment';

describe('tupik/no-mass-assignment', () => {
  const positives: ReadonlyArray<readonly [string, string, RegExp]> = [
    ['the body passed to values()', route(`async (ctx) => ctx.deps.db.insert(users).values(ctx.body)`, '', 'post', '/'), /whole request body/],
    ['the body spread into a record', route(`async (ctx) => ctx.deps.db.insert(docs).values({ ...ctx.body, ownerId: ctx.principal.id })`, '', 'post', '/'), /schema\.body/],
    ['an ORM create with data: body', route(`async ({ body, deps }) => deps.prisma.user.create({ data: body })`, '', 'post', '/'), /any column/],
    ['an update with set(body)', route(`async (ctx) => ctx.deps.db.update(users).set(ctx.body).where(eq(users.id, ctx.principal.id))`, '', 'patch'), /any column/],
    ['a local copy of the body', route(`async (ctx) => { const input = ctx.body; return ctx.deps.db.insert(users).values(input); }`, '', 'post', '/'), /any column/],
    ['the body read with json()', route(`async (ctx) => { const data = await ctx.req.json(); await ctx.deps.users.insertOne(data); }`, '', 'post', '/'), /any column/],
    ['a document update with $set', route(`async (ctx) => ctx.deps.users.updateOne({ _id: ctx.principal.id }, { $set: ctx.body })`, '', 'patch'), /any column/],
  ];

  it.each(positives)('flags %s', (_name, source, what) => {
    const result = findings(RULE, source);
    expect(result).toHaveLength(1);
    expect(result[0]?.message).toMatch(what);
  });

  const negatives: ReadonlyArray<readonly [string, string]> = [
    ['a route with schema.body', route(`async (ctx) => ctx.deps.db.insert(users).values(ctx.body)`, 'schema: { body: createUser },', 'post', '/')],
    ['a schema kept in a variable', route(`async (ctx) => ctx.deps.db.insert(users).values(ctx.body)`, 'schema: userSchemas,', 'post', '/')],
    ['fields copied one by one', route(`async (ctx) => ctx.deps.db.insert(users).values({ name: ctx.body.name, email: ctx.body.email })`, '', 'post', '/')],
    ['one field of the body', route(`async (ctx) => ctx.deps.db.update(users).set({ name: ctx.body.name })`, '', 'patch')],
    ['a response header', route(`async (ctx) => { ctx.resHeaders.set('x-trace', ctx.body); return {}; }`, '', 'post', '/')],
    ['a key-value store', route(`async (ctx) => ctx.deps.cache.put(ctx.params.id, ctx.body)`, '', 'put')],
    ['a value parsed by a schema first', route(`async (ctx) => { const input = createUser.parse(ctx.body); return ctx.deps.db.insert(users).values(input); }`, '', 'post', '/')],
    ['a write outside a route handler', `export const save = (db: Db, body: User) => db.insert(users).values(body);`],
  ];

  it.each(negatives)('does not flag %s', (_name, source) => {
    expect(findings(RULE, source)).toHaveLength(0);
  });

  it('finds the body however the handler names it', () => {
    expect(findings(RULE, route('async ({ req, deps }) => deps.db.insert(users).values(await req.json())', '', 'post', '/'))).toHaveLength(1);
    expect(findings(RULE, route('async ({ body: input, deps }) => deps.db.insert(users).values({ ...input })', '', 'post', '/'))).toHaveLength(1);
    expect(findings(RULE, route('async (ctx) => ctx.deps.db.insert(users).values(...ctx.deps.rows)', '', 'post', '/'))).toHaveLength(0);
    expect(findings(RULE, route('async (ctx) => ctx.deps.db.insert(users).values({ meta: { nested: { deep: ctx.body } } })', '', 'post', '/'))).toHaveLength(0);
    expect(findings(RULE, route('async ({ ...rest }) => rest.deps.db.insert(users).values(rest.body)', '', 'post', '/'))).toHaveLength(0);
    // One handler shared by two routes is reported once.
    const shared = `import { createModule } from '@tupik/core';\nconst options = { handler: async (ctx) => ctx.deps.db.insert(users).values(ctx.body) };\nexport const m = createModule('/u').post('/', options).put('/:id', options);`;
    expect(findings(RULE, shared)).toHaveLength(1);
  });
});
