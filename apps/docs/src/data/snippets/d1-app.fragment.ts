import { createApp, createModule } from '@tupik/core';
import { getEnv } from '@tupik/edge';
import { binding, defineEnv, secret, withEnv, type InferEnv } from '@tupik/env';
import { D1SessionStore, session } from '@tupik/middleware';
import { and, eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import { sqliteTable, text } from 'drizzle-orm/sqlite-core';
import * as s from '@tupik/schema/builders';

// «the Worker refuses to run without these|o Worker não roda sem eles»
const env = defineEnv({ DB: binding.d1<D1Database>(), CSRF_SECRET: secret({ minLength: 32 }) });
type Vars = InferEnv<typeof env>;

const notes = sqliteTable('notes', {
  id: text('id').primaryKey(),
  ownerId: text('owner_id').notNull(),
  title: text('title').notNull(),
  body: text('body').notNull(),
});

type User = { id: string };
declare module '@tupik/core' {
  interface TupikRegister {
    principal: User;
  }
}

const sessions = session<User>({ store: new D1SessionStore({ database: (bindings) => (bindings as Vars).DB }) });
const db = (ctx: Parameters<typeof getEnv>[0]) => drizzle(getEnv<Vars>(ctx).DB);

const notesModule = createModule('/notes').get('/:id', {
  schema: { params: s.object({ id: s.string() }) },
  // «owner rule: someone else's note answers 404|regra de dono: a nota de outro responde 404»
  access: {
    owner: async (ctx) => {
      const row = await db(ctx).select({ ownerId: notes.ownerId }).from(notes).where(eq(notes.id, ctx.params.id)).get();
      return row?.ownerId;
    },
  },
  handler: async (ctx) =>
    // «the owner is in the WHERE too, so the query is safe on its own|o dono também está no WHERE, então a consulta é segura sozinha»
    db(ctx)
      .select({ id: notes.id, title: notes.title, body: notes.body })
      .from(notes)
      .where(and(eq(notes.id, ctx.params.id), eq(notes.ownerId, ctx.principal.id)))
      .get(),
});

const app = createApp({ authenticate: (ctx) => sessions.get(ctx).data ?? null })
  .use(sessions)
  .register(notesModule);

export default { fetch: withEnv(env, (request, vars, ctx: ExecutionContext) => app.fetch(request, vars, ctx)) };
