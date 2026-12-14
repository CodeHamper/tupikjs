import { createApp, createModule } from '@tupik/core';
import { getTenantId, tenant } from '@tupik/middleware';
import * as s from '@tupik/schema/builders';
import { auth, db } from './services';

type User = { id: string };
type Workspace = { id: string; role: 'owner' | 'member' };
declare module '@tupik/core' {
  interface TupikRegister {
    principal: User;
  }
}

const workspaces = tenant<Workspace>({
  from: 'header', // «x-workspace-id by default|x-workspace-id por padrão»
  verify: async (ctx, workspaceId) => {
    // «authenticate, run once and reused by access|authenticate, rodado uma vez e reaproveitado pelo access»
    const user = await ctx.getPrincipal();
    // «no membership: 403 TENANT_FORBIDDEN|sem vínculo: 403 TENANT_FORBIDDEN»
    return user === null ? null : db.membership(user.id, workspaceId);
  },
});

type Ctx = Parameters<typeof workspaces.get>[0];
// «the verified id; required: true (default) guarantees it|o id verificado; required: true (padrão) garante que existe»
const tenantId = (ctx: Ctx): string => {
  const id = getTenantId(ctx);
  if (id === undefined) throw new Error('tenant() did not run');
  return id;
};
const isOwner = (ctx: Ctx) => workspaces.get(ctx)?.role === 'owner';

const projects = createModule('/projects')
  .use(workspaces)
  .access('authenticated')
  .get('/', {
    // «every query takes the verified tenant id|toda consulta recebe o id verificado do tenant»
    handler: (ctx) => db.projects(tenantId(ctx)),
  })
  .get('/:id', {
    schema: { params: s.object({ id: s.string() }) },
    handler: async (ctx) => (await db.project(tenantId(ctx), ctx.params.id)) ?? ctx.status(404).json({ code: 'NOT_FOUND' }),
  })
  .delete('/:id', {
    schema: { params: s.object({ id: s.string() }) },
    access: isOwner,
    handler: async (ctx) => {
      await db.deleteProject(tenantId(ctx), ctx.params.id);
      return ctx.status(204).text('');
    },
  });

export default createApp({ authenticate: (ctx) => auth.userFromRequest(ctx.req) }).register(projects);
