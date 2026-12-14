import { createApp, createModule } from '@tupik/core';
import { csrf, D1SessionStore, rateLimit, session } from '@tupik/middleware';
import { verifyPassword } from '@tupik/password';
import * as s from '@tupik/schema/builders';
import { users } from './users';

type User = { id: string; role: 'admin' | 'member' };

// «declare the principal once for every module|declare o principal uma vez para todos os módulos»
declare module '@tupik/core' {
  interface TupikRegister {
    principal: User;
  }
}

const sessions = session<User>({
  store: new D1SessionStore({ database: (env) => (env as Env).DB }),
  idleTimeoutMs: 30 * 60_000,
});

const app = createApp({
  // «the principal comes from the session|o principal vem da sessão»
  authenticate: (ctx) => sessions.get(ctx).data ?? null,
})
  .use(sessions)
  .use(csrf({ secret: CSRF_SECRET, session: sessions, origins: ['https://app.example.com'] }));

const Login = s.object({ email: s.string({ format: 'email' }), password: s.string({ min: 1 }) });

const auth = createModule('/auth')
  .use(rateLimit({ windowMs: 60_000, limit: 10, trust: 'cloudflare' }))
  .post('/login', {
    access: 'public',
    schema: { body: Login },
    handler: async (ctx) => {
      const user = await users.byEmail(ctx.body.email);
      if (user === undefined || !(await verifyPassword(user.passwordHash, ctx.body.password))) {
        return ctx.status(401).json({ ok: false });
      }
      // «always a new id: no session fixation|sempre um id novo: sem fixação de sessão»
      await sessions.get(ctx).create({ id: user.id, role: user.role }, { userId: user.id });
      return { ok: true };
    },
  })
  .post('/logout', {
    access: 'authenticated',
    handler: async (ctx) => {
      await sessions.get(ctx).destroy();
      return { ok: true };
    },
  })
  .post('/logout-everywhere', {
    access: 'authenticated',
    handler: async (ctx) => ({ revoked: await sessions.get(ctx).revokeAll() }),
  });

const me = createModule('/me').get('/', {
  access: 'authenticated',
  handler: (ctx) => ({ id: ctx.principal.id, role: ctx.principal.role }),
});

app.register(auth).register(me);
export default app;
