import { createHash } from 'node:crypto';
import { createUpdates, createUpdateTransport } from '@tupik/mobile';
import type { DownloadedAsset, UpdateManifest, UpdatesOptions, UpdateVerifier } from '@tupik/mobile';
import { describe, expect, it, vi } from 'vitest';
import { createVerifier } from '../index.js';
import { sha256Hex } from '../crypto.js';
import { DAY, fullTarget, installations, keys, setup, START, target, URL_BASE } from './support.js';
import type { Setup } from './support.js';

const endpoint = `${URL_BASE}/v1/apps/acme/manifest`;
const [installationId = ''] = installations(1);
const verifier: UpdateVerifier = {
  verify: (payload, signature) => createVerifier(keys.publicKey).verify(new Uint8Array(payload), signature),
  sha256: async (data) => createHash('sha256').update(data).digest('hex'),
};

/** An app on `@tupik/mobile` that talks to the server, with the bundle it runs. */
function phone(server: Setup, options: { fetch?: typeof fetch; current?: UpdatesOptions['current'] } = {}) {
  const transport = createUpdateTransport({ installationId, fetch: options.fetch ?? server.fetch });
  let current = options.current ?? { id: 'built-in', createdAt: START };
  let files: Record<string, string> = {};
  const decode = (data: Uint8Array) => new TextDecoder().decode(data);
  const installer = {
    install: vi.fn(async (manifest: UpdateManifest, bundle: Uint8Array, assets: readonly DownloadedAsset[]) => {
      current = { id: manifest.id, createdAt: manifest.createdAt };
      files = { bundle: decode(bundle), ...Object.fromEntries(assets.map((asset) => [asset.path, decode(asset.bytes)])) };
    }),
  };
  return {
    installer,
    get running() { return { ...files, id: current.id }; },
    async update() {
      const updates = createUpdates({ endpoint, ...target, current, transport, verifier, installer });
      const found = await updates.checkForUpdate();
      return found.status === 'available' ? updates.applyUpdate(found.manifest) : found;
    },
    report: () => transport.report({ endpoint, ...target, updateId: current.id }),
  };
}

describe('an app on @tupik/mobile', () => {
  it('installs a release with its assets, then a fix, then the rollback of the fix', async () => {
    const server = await setup();
    const device = phone(server);
    expect(await device.update()).toEqual({ status: 'up-to-date' });
    await server.publish('r1');
    expect(await device.update()).toEqual({ status: 'applied' });
    expect(device.running).toEqual({ id: 'r1', bundle: 'bundle r1', 'img/logo.png': 'logo r1' });
    expect(await device.update()).toEqual({ status: 'up-to-date' });
    await server.publish('r2');
    await device.update();
    expect(device.running.id).toBe('r2');
    await server.publisher().rollback(target);
    expect(await device.update()).toEqual({ status: 'applied' });
    expect(device.running).toMatchObject({ bundle: 'bundle r1', 'img/logo.png': 'logo r1' });
    expect(await device.update()).toEqual({ status: 'up-to-date' });
    await server.publish('r3');
    await device.update();
    expect(device.running.id).toBe('r3');
  });

  /** A server that was broken into, or somebody in the middle: it changes what the phone gets. */
  const tampered = (server: Setup, change: (url: string, response: Response) => Promise<Response>): typeof fetch =>
    async (input, init) => change(String(input), await server.fetch(input, init));

  it.each<[string, (manifest: UpdateManifest) => unknown]>([
    ['another bundle', (manifest) => ({ ...manifest, sha256: '0'.repeat(64) })],
    ['another address', (manifest) => ({ ...manifest, bundleUrl: 'https://evil.test/x' })],
    ['a later date', (manifest) => ({ ...manifest, createdAt: manifest.createdAt + 1 })],
    ['another asset', (manifest) => ({ ...manifest, assets: manifest.assets?.map((asset) => ({ ...asset, sha256: '0'.repeat(64) })) })],
    ['no assets', ({ assets: _none, ...manifest }) => manifest],
    ['the signature of nothing', (manifest) => ({ ...manifest, signature: 'AAAA' })],
  ])('refuses a manifest with %s', async (_name, change) => {
    const server = await setup();
    await server.publish('r1');
    const device = phone(server, { fetch: tampered(server, async (url, response) => (url.includes('/manifest?') ? Response.json(change((await response.json()) as UpdateManifest)) : response)) });
    expect(await device.update()).toEqual({ status: 'refused', reason: 'bad-signature' });
    expect(device.installer.install).not.toHaveBeenCalled();
  });

  it.each([['bundle', 'bad-bundle', 'bundle r1'], ['asset', 'bad-asset', 'logo r1']])('refuses a changed %s and installs nothing', async (_name, reason, content) => {
    const server = await setup();
    await server.publish('r1');
    const sha256 = await sha256Hex(content);
    const device = phone(server, { fetch: tampered(server, async (url, response) => (url.endsWith(sha256) ? new Response(content.replace('r1', 'xx')) : response)) });
    expect(await device.update()).toEqual({ status: 'refused', reason });
    expect(device.installer.install).not.toHaveBeenCalled();
  });
});

describe('manifest route', () => {
  it('asks for a complete target, and is never cached', async () => {
    const server = await setup();
    await server.publish('r1');
    const query = 'channel=production&platform=android&runtimeVersion=1';
    const found = await server.send('GET', `/apps/acme/manifest?${query}`);
    expect([found.status, found.headers.get('cache-control')]).toEqual([200, 'no-store']);
    const none = await server.send('GET', `/apps/acme/manifest?${query}&current=r1`);
    expect([none.status, none.headers.get('cache-control')]).toEqual([204, 'no-store']);
    for (const other of ['runtimeVersion=2', 'platform=ios', 'channel=preview']) {
      const changed = query.replace(new RegExp(`${other.split('=')[0]}=\\w+`), other);
      expect((await server.send('GET', `/apps/acme/manifest?${changed}`)).status).toBe(204);
    }
    expect((await server.send('GET', '/apps/other/manifest?' + query)).status).toBe(204);
    expect((await server.send('GET', '/apps/acme/manifest?channel=production')).status).toBe(400);
    expect((await server.send('GET', `/apps/acme/manifest?${query}`, { headers: { 'tupik-installation-id': 'ana@acme.test' } })).status).toBe(400);
  });
});

describe('files route', () => {
  it('serves bytes that a browser does not run, cached forever', async () => {
    const server = await setup();
    await server.publish('r1');
    const response = await server.send('GET', `/files/acme/production/r1/${await sha256Hex('bundle r1')}`);
    expect(Object.fromEntries(response.headers)).toMatchObject({
      'cache-control': 'public, max-age=31536000, immutable', 'content-length': '9', 'content-type': 'application/octet-stream', 'x-content-type-options': 'nosniff',
    });
    expect((await server.send('GET', `/files/acme/production/r1/${'0'.repeat(64)}`)).status).toBe(404);
    expect((await server.send('GET', '/files/acme/production/r1/..%2f..%2fsecret')).status).toBe(400);
  });
});

describe('adoption', () => {
  const install = (server: Setup, id: string, updateId: string, extra: object = {}) =>
    server.send('POST', '/apps/acme/installs', { headers: { 'tupik-installation-id': id }, json: { ...target, updateId, ...extra } });

  it('counts installations by release and channel, once each', async () => {
    const server = await setup();
    await server.publish('r1');
    await server.publish('r2');
    const ids = installations(10);
    for (const id of ids) expect((await install(server, id, 'r1')).status).toBe(204);
    for (const id of ids.slice(0, 7)) await install(server, id, 'r2');
    await install(server, ids[9] ?? '', 'built-in');
    await install(server, 'preview-installation-1', 'built-in', { channel: 'preview' });
    const row = { platform: 'android', runtimeVersion: '1' };
    expect(await server.publisher().adoption('production')).toEqual({
      since: '2026-12-12', installations: 10,
      releases: [{ ...row, releaseId: 'r2', installations: 7, share: 0.7 }, { ...row, releaseId: 'r1', installations: 2, share: 0.2 }, { ...row, releaseId: 'built-in', installations: 1, share: 0.1 }],
    });
    expect(await server.publisher().adoption('preview')).toMatchObject({ installations: 1 });
    expect(await server.service.adoption('acme', 'nothing')).toMatchObject({ installations: 0, releases: [] });
  });

  it('counts a device that rolled back in the release it runs again', async () => {
    const server = await setup();
    const device = phone(server);
    await server.publish('r1');
    await server.publish('r2');
    await device.update();
    await device.report();
    await server.publisher().rollback(target);
    await device.update();
    await device.report();
    expect((await server.publisher().adoption('production')).releases).toMatchObject([{ releaseId: 'r1', installations: 1 }]);
  });

  it('forgets devices that were not seen, in the numbers and then in the table', async () => {
    const server = await setup();
    await install(server, installationId, 'built-in');
    server.clock.now += 29 * DAY;
    expect((await server.publisher().adoption('production')).installations).toBe(1);
    server.clock.now += DAY;
    expect((await server.publisher().adoption('production')).installations).toBe(0);
    expect((await server.publisher().adoption('production', 60)).installations).toBe(1);
    server.clock.now += 61 * DAY;
    await server.service.prune('acme');
    expect((await server.publisher().adoption('production', 365)).installations).toBe(0);
  });

  it('stores neither the installation id nor anything else of the device', async () => {
    const server = await setup();
    const saved = vi.spyOn(server.releases, 'recordInstall');
    await install(server, installationId, 'built-in', { model: 'Phone X', email: 'ana@acme.test' });
    expect(saved.mock.calls).toEqual([[{ ...fullTarget, releaseId: 'built-in', day: Date.UTC(2027, 0, 10), installation: await sha256Hex(`acme\n${installationId}`) }]]);
  });

  it('refuses an update it does not know and a report without an id', async () => {
    const server = await setup();
    expect((await install(server, installationId, 'r9')).status).toBe(404);
    expect((await install(server, 'short', 'built-in')).status).toBe(400);
    expect((await server.send('POST', '/apps/acme/installs', { json: { ...target, updateId: 'built-in' } })).status).toBe(400);
    expect((await server.send('POST', '/apps/ghost/installs', { headers: { 'tupik-installation-id': installationId }, json: { ...target, updateId: 'built-in' } })).status).toBe(404);
    expect((await install(server, installationId, 'x', { note: 'x'.repeat(3000) })).status).toBe(413);
  });
});
