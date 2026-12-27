import { createApp, createModule, HttpError, readLimitedBytes } from '@tupik/core';
import { MAX_MANIFEST_ASSETS, MAX_MANIFEST_BYTES } from '@tupik/mobile';
import * as s from '@tupik/schema/builders';
import { allows } from './auth.js';
import { APP_ID, CHANNEL, INSTALLATION_ID, RELEASE_ID, RUNTIME_VERSION, SHA256 } from './names.js';
import { createUpdatesService } from './service.js';
import type { UpdatesServiceOptions } from './service.js';
import type { Authenticator, Grant, Scope } from './types.js';

export interface UpdatesServerOptions extends UpdatesServiceOptions {
  /** How the callers that publish, roll back or read the numbers are known. With several, a caller has the grants of all of them. */
  readonly auth: Authenticator | readonly Authenticator[];
}

const appId = s.string({ max: 64, pattern: APP_ID });
const channel = s.string({ max: 64, pattern: CHANNEL });
const releaseId = s.string({ max: 100, pattern: RELEASE_ID });
const sha256 = s.string({ pattern: SHA256 });
const size = s.number({ int: true, min: 0, max: Number.MAX_SAFE_INTEGER });
const target = { platform: s.enum(['ios', 'android']), runtimeVersion: s.string({ max: 64, pattern: RUNTIME_VERSION }) };
const percentage = s.number({ min: 0, max: 100 });
const signed = { createdAt: s.number({ int: true, min: 1, max: Number.MAX_SAFE_INTEGER }), signature: s.string({ min: 1, max: 512 }) };
const deploymentId = s.string({ min: 1, max: 128 });

const AppParams = s.object({ appId });
const ChannelParams = s.object({ appId, channel });
const ReleaseParams = s.object({ appId, channel, releaseId });
const FileParams = s.object({ appId, channel, releaseId, sha256 });

const ReleaseBody = s.object({
  ...target,
  bundle: s.object({ sha256, size: s.number({ int: true, min: 1, max: Number.MAX_SAFE_INTEGER }) }),
  assets: s.array(s.object({ path: s.string({ min: 1, max: 512 }), sha256, size }), { max: MAX_MANIFEST_ASSETS }).default([]),
});
const ActivateBody = s.object({ ...signed, rollout: percentage.default(100) });
const RolloutBody = s.object({ ...target, deploymentId, percentage });
const RollbackBody = s.object({ ...target, from: deploymentId, to: releaseId.optional(), manifest: s.object(signed).optional() });
const InstallBody = s.object({ ...target, channel, updateId: deploymentId });
const ManifestQuery = s.object({ ...target, channel, current: s.string({ max: 128 }).optional() });

type RequestLike = { readonly headers: { get(name: string): string | null } };

function installationId(req: RequestLike): string | undefined {
  const id = req.headers.get('tupik-installation-id') ?? undefined;
  if (id !== undefined && !INSTALLATION_ID.test(id)) {
    throw new HttpError('tupik-installation-id must have 16 to 64 letters, digits, "_" or "-"', { status: 400, code: 'INVALID_INSTALLATION_ID' });
  }
  return id;
}

/** What a caller may do, never empty, and the errors of the authenticators that could not tell. */
type Caller = { readonly grants: readonly Grant[]; readonly failures: readonly unknown[] };
interface ChannelContext {
  readonly principal: Caller;
  readonly params: { readonly appId: string; readonly channel: string };
}

const grantOf = ({ principal, params }: ChannelContext, scope?: Scope): Grant | undefined =>
  principal.grants.find((grant) => allows(grant, params.appId, params.channel, scope));

/** The access rule of the routes of a channel: one grant with this app, this channel and this scope. */
const scoped = (scope?: Scope) => (ctx: ChannelContext): boolean => {
  if (grantOf(ctx, scope) !== undefined) return true;
  // The missing grant may be the one of an authenticator that failed: an error of the server, which is logged and which the
  // publisher tries again, and not a 403.
  if (ctx.principal.failures.length > 0) throw ctx.principal.failures[0];
  return false;
};

/** The name for the history, of the grant that let the caller in. */
const nameOf = (ctx: ChannelContext, scope: Scope): string => (grantOf(ctx, scope) as Grant).by; // `scoped(scope)` found it

/** The API of the update server, as a Tupik app for any runtime, and the rules under it for scheduled work. */
export function createUpdatesServer(options: UpdatesServerOptions) {
  const service = createUpdatesService(options);
  const authenticators = typeof options.auth === 'function' ? [options.auth] : options.auth;

  const authenticate = async (ctx: { readonly req: RequestLike }): Promise<Caller | null> => {
    const token = /^Bearer ([^\s]+)$/i.exec(ctx.req.headers.get('authorization') ?? '')?.[1];
    if (token === undefined) return null;
    const grants: Grant[] = [];
    const failures: unknown[] = [];
    for (const authenticator of authenticators) {
      try {
        grants.push(...[(await authenticator(token)) ?? []].flat());
      } catch (error) {
        failures.push(error);
      }
    }
    if (grants.length > 0) return { grants, failures };
    // Nobody knows the token, but one could not tell: that is an error of the server, not a 401.
    if (failures.length > 0) throw failures[0];
    return null;
  };

  /** What phones call. Nothing here needs a credential: the signature is what the app trusts. */
  const devices = createModule<Record<string, unknown>, '/v1', Caller>('/v1')
    .get('/apps/:appId/manifest', {
      access: 'public',
      schema: { params: AppParams, query: ManifestQuery },
      handler: async (ctx) => {
        const { current, ...query } = ctx.query;
        ctx.header('cache-control', 'no-store');
        const manifest = await service.manifest({ ...ctx.params, ...query }, installationId(ctx.req), current);
        return manifest === undefined ? new Response(null, { status: 204, headers: { 'cache-control': 'no-store' } }) : ctx.json(manifest);
      },
    })
    .post('/apps/:appId/installs', {
      access: 'public',
      bodyLimit: 2048,
      schema: { params: AppParams, body: InstallBody },
      handler: async (ctx) => {
        const id = installationId(ctx.req);
        if (id === undefined) throw new HttpError('tupik-installation-id is required', { status: 400, code: 'INVALID_INSTALLATION_ID' });
        const { updateId, ...body } = ctx.body;
        await service.recordInstall({ ...ctx.params, ...body }, id, updateId);
        return new Response(null, { status: 204 });
      },
    })
    .get('/files/:appId/:channel/:releaseId/:sha256', {
      access: 'public',
      schema: { params: FileParams },
      handler: async (ctx) => {
        const file = await service.file(ctx.params, ctx.params.sha256);
        if (file === undefined) throw new HttpError('There is no such file', { status: 404, code: 'FILE_NOT_FOUND' });
        return new Response(file.body, {
          headers: {
            // The name is the hash of the content, so a copy never goes out of date.
            'cache-control': 'public, max-age=31536000, immutable',
            'content-length': String(file.size),
            // Never the type of the publisher: a page uploaded here must not run on this origin.
            'content-type': 'application/octet-stream',
            'x-content-type-options': 'nosniff',
            etag: `"${ctx.params.sha256}"`,
          },
        });
      },
    });

  /** What the CI of the app calls. */
  const channels = createModule<Record<string, unknown>, '/v1/apps/:appId/channels/:channel', Caller>('/v1/apps/:appId/channels/:channel')
    .get('/status', {
      access: scoped(),
      schema: { params: ChannelParams, query: s.object(target) },
      handler: (ctx) => service.status({ ...ctx.params, ...ctx.query }),
    })
    .get('/adoption', {
      access: scoped('read'),
      schema: { params: ChannelParams, query: s.object({ days: s.number({ coerce: true, int: true, min: 1, max: 365 }).default(30) }) },
      handler: (ctx) => service.adoption(ctx.params.appId, ctx.params.channel, ctx.query.days),
    })
    .patch('/rollout', {
      access: scoped('rollout'),
      schema: { params: ChannelParams, body: RolloutBody },
      handler: (ctx) => {
        const { deploymentId: id, percentage: value, ...body } = ctx.body;
        return service.setRollout({ ...ctx.params, ...body }, id, value);
      },
    })
    .post('/rollback', {
      access: scoped('rollback'),
      schema: { params: ChannelParams, body: RollbackBody },
      handler: (ctx) => {
        const { from, to, manifest, ...body } = ctx.body;
        return service.rollback({ ...ctx.params, ...body }, { from, to, manifest }, nameOf(ctx, 'rollback'));
      },
    })
    .get('/releases/:releaseId', {
      access: scoped(),
      schema: { params: ReleaseParams },
      handler: (ctx) => service.release(ctx.params),
    })
    .put('/releases/:releaseId', {
      access: scoped('publish'),
      // The default, 1 MiB, is less than the most assets with the longest paths. A list over this limit would make a manifest
      // over it too, which the apps refuse.
      bodyLimit: MAX_MANIFEST_BYTES,
      schema: { params: ReleaseParams, body: ReleaseBody },
      handler: (ctx) => service.prepare({ ...ctx.params, ...ctx.body }),
    })
    .put('/releases/:releaseId/files/:sha256', {
      access: scoped('publish'),
      schema: { params: FileParams },
      handler: async (ctx) => {
        if (ctx.req.headers.get('content-type') !== 'application/octet-stream') {
          throw new HttpError('Send the file as application/octet-stream', { status: 415, code: 'UNSUPPORTED_MEDIA_TYPE' });
        }
        await service.upload(ctx.params, ctx.params.sha256, async (limit) => {
          const { body } = ctx.req;
          // Always over a plain ArrayBuffer: it is allocated by `readLimitedBytes`.
          return body === null ? new Uint8Array(0) : ((await readLimitedBytes(body, limit)) as Uint8Array<ArrayBuffer>);
        });
        return new Response(null, { status: 204 });
      },
    })
    .post('/releases/:releaseId/activate', {
      access: scoped('publish'),
      schema: { params: ReleaseParams, body: ActivateBody },
      handler: (ctx) => {
        const { rollout, ...manifest } = ctx.body;
        return service.activate(ctx.params, manifest, rollout, nameOf(ctx, 'publish'));
      },
    });

  // `accessFirst`: a caller without a credential gets its 401 before any body is read.
  const app = createApp({ authenticate, accessFirst: true, errorFormat: 'problem' }).register(devices).register(channels);
  return { app, service };
}

export type UpdatesServer = ReturnType<typeof createUpdatesServer>;
