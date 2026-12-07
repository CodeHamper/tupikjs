import { createApp, createModule } from '@tupik/core';

interface User {
  id: string;
}

// The principal type every route sees as `ctx.principal`.
declare module '@tupik/core' {
  interface TupikRegister {
    principal: User;
  }
}

// Every route declares who may call it (`access`): see AGENTS.md.
const hello = createModule()
  .get('/', { access: 'public', handler: () => ({ message: 'Hello from Tupik on Cloudflare Workers' }) })
  .get('/hello/:name', { access: 'public', handler: (ctx) => ctx.json({ hello: ctx.params.name }) });

const me = createModule('/me').get('/', {
  access: 'authenticated',
  handler: (ctx) => ({ id: ctx.principal.id }),
});

export const app = createApp({
  // Return the signed-in principal (from a session cookie or a verified JWT) or null.
  // While it returns null, routes with access 'authenticated' answer 401.
  authenticate: (): User | null => null,
}).register(hello, me);
