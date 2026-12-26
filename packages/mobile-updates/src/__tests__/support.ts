import type { UpdateTarget } from '../index.js';
import {
  createMemoryAssetStore,
  createMemoryReleaseStore,
  createPublisher,
  createSigner,
  createTokenAuth,
  createUpdatesServer,
  createVerifier,
  generateSigningKeys,
  generateToken,
} from '../index.js';
import type { Authenticator, Publication, PublisherOptions, ReleaseStore, Scope, UpdatesServerOptions } from '../index.js';

export const DAY = 86_400_000;
export const START = Date.UTC(2027, 0, 10, 12);
export const URL_BASE = 'https://updates.acme.test';
export const target = { channel: 'production', platform: 'android', runtimeVersion: '1' } as const satisfies Omit<UpdateTarget, 'appId'>;
export const fullTarget: UpdateTarget = { appId: 'acme', ...target };

export const bytes = (text: string): Uint8Array<ArrayBuffer> => new TextEncoder().encode(text);

export const keys = await generateSigningKeys();
export const otherKeys = await generateSigningKeys();

export interface ServerSetup extends Partial<Omit<UpdatesServerOptions, 'releases' | 'assets'>> {
  readonly releases?: ReleaseStore;
  /** The server holds the signing key of the app. */
  readonly signer?: boolean;
}

/** A server in memory with a clock that only moves when told to. */
export async function setup(options: ServerSetup = {}) {
  const clock = { now: START };
  const now = () => clock.now;
  const assets = createMemoryAssetStore();
  const releases = options.releases ?? createMemoryReleaseStore();
  const tokens = new Map<string, string>();
  const grants: Parameters<typeof createTokenAuth>[0] & object = [];
  const list = grants as { name: string; appId: string; scopes: Scope[]; sha256: string; channels?: string[]; expiresAt?: number }[];
  const issue = async (name: string, appId: string, scopes: Scope[], extra: { channels?: string[]; expiresAt?: number } = {}) => {
    const { token, sha256 } = await generateToken();
    tokens.set(name, token);
    list.push({ name, appId, scopes, sha256, ...extra });
    return token;
  };
  const ci = await issue('ci', 'acme', ['publish', 'rollout', 'rollback', 'read']);
  const auth: Authenticator = (token) => createTokenAuth(list, { now })(token);
  const verifier = createVerifier(keys.publicKey);
  const { app, service } = createUpdatesServer({
    apps: [
      options.signer === true ? { id: 'acme', verifier, signer: createSigner(keys.privateKey) } : { id: 'acme', verifier },
      { id: 'other', verifier: createVerifier(otherKeys.publicKey) },
    ],
    publicUrl: URL_BASE,
    auth,
    now,
    ...options,
    releases,
    assets,
  });
  const requests: string[] = [];
  const redirects: (string | undefined)[] = [];
  const fetch: typeof globalThis.fetch = async (input, init) => {
    // It belongs to a real network, so it is only written down.
    const { redirect, ...rest } = init ?? {};
    redirects.push(redirect);
    const request = new Request(input as string, rest);
    requests.push(`${request.method} ${new URL(request.url).pathname}`);
    return app.fetch(request);
  };
  const publisher = (extra: Partial<PublisherOptions> = {}) =>
    createPublisher({ url: URL_BASE, appId: 'acme', token: ci, signer: createSigner(keys.privateKey), fetch, now, sleep: async () => undefined, ...extra });
  /** Publishes a release whose content comes from its id, one minute after the last one. */
  const publish = async (releaseId: string, extra: Partial<Publication> = {}) => {
    clock.now += 60_000;
    return publisher().publish({ ...target, releaseId, bundle: bytes(`bundle ${releaseId}`), assets: [{ path: 'img/logo.png', bytes: bytes(`logo ${releaseId}`) }], ...extra });
  };
  const send = (method: string, path: string, { token, json, headers }: { token?: string; json?: unknown; headers?: Record<string, string> } = {}) =>
    fetch(`${URL_BASE}/v1${path}`, {
      method,
      headers: {
        ...(token === undefined ? {} : { authorization: `Bearer ${token}` }),
        ...(json === undefined ? {} : { 'content-type': 'application/json' }),
        ...headers,
      },
      ...(json === undefined ? {} : { body: JSON.stringify(json) }),
    });
  return { app, service, assets, releases, clock, now, issue, ci, fetch, publisher, publish, send, requests, redirects };
}

export type Setup = Awaited<ReturnType<typeof setup>>;

/** Installation ids, the same in every run. */
export const installations = (count: number): string[] => Array.from({ length: count }, (_, index) => `installation-${String(index).padStart(6, '0')}`);
