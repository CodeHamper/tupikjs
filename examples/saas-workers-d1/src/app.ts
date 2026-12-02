import { createApp, createModule } from '@tupik/core';
import type { TupikContext } from '@tupik/core';
import { clientIp, csrf, D1SessionStore, DurableObjectRateLimitStore, getClientIp, rateLimit, session, tenant } from '@tupik/middleware';
import { defineSubjectRequests, generateOpenApiDocument } from '@tupik/openapi';
import type { OpenApiDocument } from '@tupik/openapi';
import { sessionModule, signInModule } from './auth.js';
import type { SessionData, Workspace } from './context.js';
import type { AppEnv } from './env.js';
import { patientsModule } from './patients.js';

type AnyContext = TupikContext<Record<string, unknown>, Record<string, unknown>>;

/** The whole API for one environment. The Worker builds it once per isolate (`src/worker.ts`). */
export function createSaasApp(env: AppEnv) {
  const db = env.DB;
  const sessions = session<SessionData>({ store: new D1SessionStore({ database: db }) });

  // Counters live in one Durable Object per key, so every isolate shares them.
  const store = new DurableObjectRateLimitStore({ namespace: env.RATE_LIMITER });
  const limit = (scope: string, max: number, key: (ctx: AnyContext) => string | undefined | Promise<string | undefined>) => {
    const keyGenerator = async (ctx: AnyContext): Promise<string | undefined> => {
      const value = await key(ctx);
      return value === undefined ? undefined : `${scope}:${value}`;
    };
    return rateLimit({ windowMs: 60_000, limit: max, store, keyGenerator });
  };

  const tenants = tenant<Workspace>({
    from: 'header', // x-workspace-id
    required: false, // routes refuse a missing workspace in `access`, after the 401 for anonymous requests
    verify: async (ctx, workspaceId) => {
      // `getPrincipal()` runs `authenticate` once per request, here before `access`.
      const userId = (await ctx.getPrincipal())?.id;
      if (userId === undefined) return null;
      return db
        .prepare('SELECT w.id, w.name, m.role FROM memberships m JOIN workspaces w ON w.id = m.workspace_id WHERE m.workspace_id = ?1 AND m.user_id = ?2')
        .bind(workspaceId, userId)
        .first<Workspace>();
    },
  });

  const services = { db, sessions, tenants, authLimit: limit('auth', 10, getClientIp) };

  const privacy = defineSubjectRequests({
    export: async (userId) => ({
      user: await db.prepare('SELECT id, email, name FROM users WHERE id = ?1').bind(userId).first(),
      workspaces: (await db.prepare('SELECT workspace_id, role FROM memberships WHERE user_id = ?1').bind(userId).all()).results,
    }),
    // Patient records stay with the workspace (clinical retention); the account is anonymised and signed out everywhere.
    erase: async (userId) => {
      await db.batch([
        db.prepare("UPDATE users SET email = 'erased-' || id || '@invalid', name = '', password_hash = '' WHERE id = ?1").bind(userId),
        db.prepare('DELETE FROM memberships WHERE user_id = ?1').bind(userId),
      ]);
      await sessions.revokeUser(userId);
    },
  });

  let openApi: OpenApiDocument | undefined;
  const docs = createModule().get('/openapi.json', {
    access: 'public',
    handler: (): OpenApiDocument => (openApi ??= generateOpenApiDocument(app, {
      info: { title: 'Clinic SaaS', version: '1.0.0' },
      securitySchemes: { session: { type: 'apiKey', in: 'cookie', name: '__Host-tupik_session' } },
    })),
  });

  const authenticate = (ctx: AnyContext) => {
    const userId = sessions.get(ctx).userId;
    return userId === undefined ? null : { id: userId };
  };

  const app = createApp({ authenticate })
    .use(clientIp({ trust: 'cloudflare' }))
    .use(sessions)
    .use(csrf({ secret: env.SESSION_SECRET, session: sessions, origins: [env.APP_ORIGIN] }))
    .use(limit('api', 300, async (ctx) => (await ctx.getPrincipal())?.id ?? getClientIp(ctx)))
    .register(sessionModule(services), signInModule(services), patientsModule(services), privacy, docs);
  return app;
}

export type SaasApp = ReturnType<typeof createSaasApp>;
