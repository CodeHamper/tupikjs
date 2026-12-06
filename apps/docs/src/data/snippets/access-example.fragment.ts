import { createApp, createModule } from '@tupik/core';

declare module '@tupik/core' {
  interface TupikRegister {
    principal: User; // «typed ctx.principal in every module|ctx.principal tipado em todos os módulos»
  }
}

const admin = createModule('/admin')
  .access((ctx) => ctx.principal.role === 'admin') // «module default: a policy|padrão do módulo: uma política»
  .get('/stats', { handler: () => ({ users: 42 }) })
  .delete('/cache', { access: 'authenticated', handler: () => ({ cleared: true }) }); // «the route's own rule wins|a regra da rota vence»

const feed = createModule('/feed').get('/', {
  access: { auth: 'optional' }, // «anonymous passes; ctx.principal is User | null|anônimo passa; ctx.principal é User | null»
  handler: (ctx) => ({ personalized: ctx.principal !== null }),
});

const app = createApp({ authenticate: (ctx) => findUser(ctx.req.headers.get('authorization')) })
  .register(admin)
  .register(feed);
