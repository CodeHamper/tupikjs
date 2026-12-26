import { manifestPayload } from '@tupik/mobile';
import { describe, expect, it, vi } from 'vitest';
import { createMemoryReleaseStore, createPublisher, createSigner, createUpdatesServer, createVerifier } from '../index.js';
import type { ReleaseStore } from '../index.js';
import { sha256Hex } from '../crypto.js';
import { bytes, fullTarget, keys, otherKeys, setup, target, URL_BASE } from './support.js';

const status = async (response: Promise<Response>) => {
  const answer = await response;
  return [answer.status, ((await answer.json()) as { code?: string }).code];
};

const bundle = { sha256: await sha256Hex('bundle'), size: 6 };
const declared = { platform: 'android', runtimeVersion: '1', bundle, assets: [] };
const releasePath = '/apps/acme/channels/production/releases/r1';

describe('publish', () => {
  it('sends the files once, signs, and makes the release current', async () => {
    const server = await setup();
    const same = bytes('shared');
    const sha = await sha256Hex(same);
    const result = await server.publish('r1', { assets: [{ path: 'a.png', bytes: same }, { path: 'b/c.png', bytes: same }] });
    expect(result).toEqual({ published: true, uploaded: 2 });
    expect(server.assets.keys()).toEqual([await sha256Hex('bundle r1'), sha].map((sha256) => `acme/production/r1/${sha256}`).sort());

    const manifest = await server.service.manifest(fullTarget);
    const files = `${URL_BASE}/v1/files/acme/production/r1`;
    expect(manifest).toEqual({
      id: 'r1', ...target, createdAt: server.clock.now, bundleUrl: `${files}/${await sha256Hex('bundle r1')}`, size: 9, sha256: await sha256Hex('bundle r1'),
      assets: ['a.png', 'b/c.png'].map((path) => ({ path, url: `${files}/${sha}`, size: 6, sha256: sha })),
      signature: expect.any(String) as string,
    });
    const { signature = '', ...fields } = manifest ?? {};
    expect(await createVerifier(keys.publicKey).verify(manifestPayload(fields as never), signature)).toBe(true);
    expect((await server.service.status(fullTarget)).current).toMatchObject({ id: 'r1', kind: 'publish', baseId: null, rollout: 100, by: 'ci' });
  });

  it('answers the same for a repeated publication, and refuses other content under the same id', async () => {
    const server = await setup();
    await server.publish('r1');
    const { signature } = (await server.service.manifest(fullTarget)) ?? {};
    expect(await server.publish('r1')).toEqual({ published: false, uploaded: 0 });
    expect((await server.service.status(fullTarget)).history).toHaveLength(1);
    expect((await server.service.manifest(fullTarget))?.signature).toBe(signature);
    await expect(server.publish('r1', { bundle: bytes('something else') })).rejects.toMatchObject({ status: 409, code: 'RELEASE_CONFLICT' });
    await expect(server.publish('r1', { platform: 'ios' })).rejects.toMatchObject({ code: 'RELEASE_CONFLICT' });
  });

  it('continues a publication that stopped in the middle, sending only what is missing', async () => {
    const server = await setup();
    const cut = server.publisher({ fetch: async (input, init) => (String(input).endsWith('/activate') ? new Response('', { status: 400 }) : server.fetch(input, init)) });
    const publication = { ...target, releaseId: 'r1', bundle: bytes('b'), assets: [{ path: 'a', bytes: bytes('a') }] };
    await expect(cut.publish(publication)).rejects.toMatchObject({ status: 400, code: 'HTTP_ERROR' });
    expect(await server.service.manifest(fullTarget)).toBeUndefined();
    await server.assets.delete(`acme/production/r1/${await sha256Hex('a')}`);
    expect(await server.publisher().publish(publication)).toEqual({ published: true, uploaded: 1 });
  });

  it('never makes a release current while a file is missing', async () => {
    const server = await setup();
    const token = server.ci;
    expect((await server.send('PUT', releasePath, { token, json: declared })).status).toBe(200);
    const createdAt = server.clock.now;
    const payload = manifestPayload({ id: 'r1', ...target, createdAt, bundleUrl: `${URL_BASE}/v1/files/acme/production/r1/${bundle.sha256}`, ...bundle });
    const signature = await createSigner(keys.privateKey).sign(payload);
    expect(await status(server.send('POST', `${releasePath}/activate`, { token, json: { createdAt, signature } }))).toEqual([409, 'FILES_MISSING']);
    await server.service.upload({ appId: 'acme', channel: 'production', releaseId: 'r1' }, bundle.sha256, async () => bytes('bundle'));
    expect((await server.send('POST', `${releasePath}/activate`, { token, json: { createdAt, signature } })).status).toBe(200);
  });

  it('publishes both of two releases that arrive together, one after the other', async () => {
    const server = await setup();
    const publisher = server.publisher();
    const publication = (releaseId: string) => publisher.publish({ ...target, releaseId, bundle: bytes(releaseId) });
    expect(await Promise.all([publication('r1'), publication('r2'), publication('r3')])).toEqual(Array(3).fill({ published: true, uploaded: 1 }));
    const { history } = await server.service.status(fullTarget);
    expect(history.map(({ id }) => id).sort()).toEqual(['r1', 'r2', 'r3']);
    // Strictly newer each time, or an app would refuse the later one.
    expect(new Set(history.map(({ createdAt }) => createdAt)).size).toBe(3);
  });

  it('gives up when the timeline never stops changing', async () => {
    const releases: ReleaseStore = { ...createMemoryReleaseStore(), saveTimeline: async () => false };
    const server = await setup({ releases });
    await expect(server.publish('r1')).rejects.toMatchObject({ status: 409, code: 'CONCURRENT_CHANGE' });
  });
});

describe('integrity', () => {
  it('refuses a release signed with another key, and shows nothing of it', async () => {
    const server = await setup();
    await expect(server.publisher({ signer: createSigner(otherKeys.privateKey) }).publish({ ...target, releaseId: 'r1', bundle: bytes('b') })).rejects.toMatchObject({ status: 422, code: 'BAD_SIGNATURE' });
    await expect(server.publisher({ signer: { sign: async () => 'not base64!' } }).publish({ ...target, releaseId: 'r1', bundle: bytes('b') })).rejects.toMatchObject({ code: 'BAD_SIGNATURE' });
    expect(await server.service.manifest(fullTarget)).toBeUndefined();
  });

  it('accepts the old and the new key while the app changes keys', async () => {
    const server = await setup({ apps: [{ id: 'acme', verifier: createVerifier([otherKeys.publicKey, keys.publicKey]) }] });
    expect(await server.publish('r1')).toMatchObject({ published: true });
  });

  it.each([
    ['other content of the same size', 'BUNDLE', [422, 'FILE_MISMATCH']],
    ['less content', 'bun', [422, 'FILE_MISMATCH']],
    ['nothing', null, [422, 'FILE_MISMATCH']],
    ['more than was declared', 'bundle and more', [413, 'PAYLOAD_TOO_LARGE']],
  ])('refuses a file with %s', async (_name, body, expected) => {
    const server = await setup();
    await server.send('PUT', releasePath, { token: server.ci, json: declared });
    const headers = { authorization: `Bearer ${server.ci}`, 'content-type': 'application/octet-stream' };
    expect(await status(server.fetch(`${URL_BASE}/v1${releasePath}/files/${bundle.sha256}`, { method: 'PUT', headers, body }))).toEqual(expected);
    expect(server.assets.keys()).toEqual([]);
  });

  it('refuses a file that was not declared, or of a release that was not', async () => {
    const server = await setup();
    const headers = { 'content-type': 'application/octet-stream' };
    const path = `${releasePath}/files/${'0'.repeat(64)}`;
    expect(await status(server.send('PUT', path, { token: server.ci, headers }))).toEqual([404, 'RELEASE_NOT_FOUND']);
    await server.send('PUT', releasePath, { token: server.ci, json: declared });
    expect(await status(server.send('PUT', path, { token: server.ci, headers }))).toEqual([404, 'FILE_NOT_DECLARED']);
    expect(await status(server.send('PUT', path, { token: server.ci }))).toEqual([415, 'UNSUPPORTED_MEDIA_TYPE']);
  });

  it.each([
    ['a path out of the folder', { assets: [{ path: '../x', ...bundle }] }, [422, 'INVALID_RELEASE']],
    ['the same path twice', { assets: [{ path: 'x', ...bundle }, { path: 'x', ...bundle }] }, [422, 'INVALID_RELEASE']],
    ['one hash with two sizes', { assets: [{ path: 'x', ...bundle, size: 7 }] }, [422, 'INVALID_RELEASE']],
    ['too many assets', { assets: ['a', 'b', 'c'].map((path) => ({ path, ...bundle })) }, [422, 'TOO_MANY_ASSETS']],
    ['a bundle over the limit', { bundle: { ...bundle, size: 101 } }, [413, 'RELEASE_TOO_LARGE']],
    ['a sum over the limit', { assets: [{ path: 'x', sha256: '0'.repeat(64), size: 95 }] }, [413, 'RELEASE_TOO_LARGE']],
    ['an unknown platform', { platform: 'web' }, [400, 'VALIDATION_ERROR']],
  ])('refuses a release with %s', async (_name, changes, expected) => {
    const server = await setup({ maxAssets: 2, maxReleaseBytes: 100 });
    expect(await status(server.send('PUT', releasePath, { token: server.ci, json: { ...declared, ...changes } }))).toEqual(expected);
  });

  it('keeps the name of the built-in bundle for itself', async () => {
    const server = await setup();
    await expect(server.publish('built-in')).rejects.toMatchObject({ code: 'INVALID_RELEASE' });
  });

  it('refuses a date in the future, which would block every later update', async () => {
    const server = await setup();
    const ahead = (ms: number) => server.publisher({ now: () => server.clock.now + ms });
    await expect(ahead(10 * 60_000).publish({ ...target, releaseId: 'r1', bundle: bytes('b') })).rejects.toMatchObject({ code: 'DATE_IN_FUTURE' });
    expect(await ahead(60_000).publish({ ...target, releaseId: 'r1', bundle: bytes('b') })).toMatchObject({ published: true });
    // The clock of the next publisher is behind that date: it still signs a later one.
    expect(await ahead(0).publish({ ...target, releaseId: 'r2', bundle: bytes('c') })).toMatchObject({ published: true });
  });
});

describe('access', () => {
  const calls: [method: string, path: string, scope: string, json?: unknown][] = [
    ['PUT', releasePath, 'publish', declared],
    ['PUT', `${releasePath}/files/${bundle.sha256}`, 'publish'],
    ['POST', `${releasePath}/activate`, 'publish', { createdAt: 1, signature: 'x' }],
    ['PATCH', '/apps/acme/channels/production/rollout', 'rollout', { platform: 'android', runtimeVersion: '1', deploymentId: 'r1', percentage: 5 }],
    ['POST', '/apps/acme/channels/production/rollback', 'rollback', { platform: 'android', runtimeVersion: '1', from: 'r1' }],
    ['GET', '/apps/acme/channels/production/adoption', 'read'],
    ['GET', '/apps/acme/channels/production/status?platform=android&runtimeVersion=1', 'any'],
    ['GET', releasePath, 'any'],
  ];

  it.each(calls)('%s %s needs a token with the scope %s, of this app and channel', async (method, path, scope, json) => {
    const server = await setup();
    const call = async (token?: string) => (await server.send(method, path, { ...(token === undefined ? {} : { token }), json })).status;
    expect(await call()).toBe(401);
    expect(await call('tup_wrong')).toBe(401);
    expect(await call(await server.issue('expired', 'acme', ['publish', 'rollout', 'rollback', 'read'], { expiresAt: server.clock.now }))).toBe(401);
    expect(await call(await server.issue('other app', 'other', ['publish', 'rollout', 'rollback', 'read']))).toBe(403);
    expect(await call(await server.issue('other channel', 'acme', ['publish', 'rollout', 'rollback', 'read'], { channels: ['preview'] }))).toBe(403);
    if (scope === 'any') return;
    const rest = (['publish', 'rollout', 'rollback', 'read'] as const).filter((each) => each !== scope);
    expect(await call(await server.issue('other scopes', 'acme', rest))).toBe(403);
    expect(await call(await server.issue('right', 'acme', [scope as 'publish'], { channels: ['production'] }))).not.toBe(403);
  });

  it('reads no body of a caller without a token', async () => {
    const server = await setup();
    const response = await server.fetch(`${URL_BASE}/v1${releasePath}`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: '{' });
    expect(response.status).toBe(401);
  });

  it('answers 404 for an app the server does not have, even to a grant for it', async () => {
    const server = await setup({ apps: async (id) => (id === 'acme' ? { id, verifier: createVerifier(keys.publicKey) } : undefined) });
    expect(await server.publish('r1')).toMatchObject({ published: true });
    const token = await server.issue('ghost', 'ghost', ['publish']);
    expect(await status(server.send('GET', '/apps/ghost/channels/production/status?platform=ios&runtimeVersion=1', { token }))).toEqual([404, 'APP_NOT_FOUND']);
  });
});

describe('configuration', () => {
  it('refuses addresses and apps that could not work', async () => {
    await expect(setup({ publicUrl: 'http://updates.acme.test' })).rejects.toThrow(/https/);
    await expect(setup({ filesUrl: 'cdn.acme.test' })).rejects.toThrow(/filesUrl/);
    const app = { id: 'acme', verifier: createVerifier(keys.publicKey) };
    await expect(setup({ apps: [app, app] })).rejects.toThrow(/same id/);
    await expect(setup({ apps: [{ ...app, id: 'A/b' }] })).rejects.toThrow(/lower-case/);
  });

  it('signs the address of a CDN, and keeps the signed address of old releases when it changes', async () => {
    const server = await setup({ filesUrl: 'https://cdn.acme.test/ota/' });
    await server.publish('r1');
    expect((await server.service.manifest(fullTarget))?.bundleUrl).toMatch(/^https:\/\/cdn\.acme\.test\/ota\/acme\/production\/r1\/\w{64}$/);
    const moved = createUpdatesServer({ apps: [], auth: [], publicUrl: 'https://new.acme.test', releases: server.releases, assets: server.assets });
    expect((await moved.service.manifest(fullTarget))?.bundleUrl).toMatch(/^https:\/\/cdn\.acme\.test\//);
  });
});

describe('publisher', () => {
  it('tries again after a lost answer, a 5xx or a 429, and not after a refusal', async () => {
    const server = await setup();
    const sleep = vi.fn(async () => undefined);
    let failures = 0;
    const flaky: typeof fetch = async (input, init) => {
      const answer = await server.fetch(input, init);
      failures += 1;
      // The server did the work each time, and the publisher does not know.
      if (failures % 4 === 1) throw new TypeError('connection reset');
      if (failures % 4 === 2) return new Response('<html>', { status: 502 });
      if (failures % 4 === 3) return Response.json({ code: 'TOO_MANY', title: 'Slow down' }, { status: 429 });
      return answer;
    };
    expect(await server.publisher({ fetch: flaky, sleep }).publish({ ...target, releaseId: 'r1', bundle: bytes('b') })).toMatchObject({ uploaded: 1 });
    expect(sleep.mock.calls.slice(0, 3)).toEqual([[500], [1000], [2000]]);
    expect((await server.service.status(fullTarget)).history).toHaveLength(1);
    const down = server.publisher({ fetch: async () => new Response('"down"', { status: 503 }), sleep });
    await expect(down.status(target)).rejects.toMatchObject({ status: 503, code: 'HTTP_ERROR' });
  });

  it('needs a signer to publish, and something published to change', async () => {
    const server = await setup();
    const publisher = createPublisher({ url: URL_BASE, appId: 'acme', token: async () => server.ci, fetch: server.fetch });
    await expect(publisher.publish({ ...target, releaseId: 'r1', bundle: bytes('b') })).rejects.toThrow(/signer/);
    await expect(publisher.setRollout(target, 5)).rejects.toThrow(/Nothing was published/);
  });

  it('does not send a file the server asks for and the release does not have', async () => {
    const server = await setup();
    const wrong: typeof fetch = async () => Response.json({ state: 'pending', missing: ['f'.repeat(64)] });
    await expect(server.publisher({ fetch: wrong }).publish({ ...target, releaseId: 'r1', bundle: bytes('b') })).rejects.toThrow(/does not have/);
  });
});
