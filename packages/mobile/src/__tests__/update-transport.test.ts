import { afterEach, describe, expect, it, vi } from 'vitest';
import { createUpdateTransport, MAX_MANIFEST_ASSETS, MAX_MANIFEST_BYTES } from '../index.js';
import type { UpdateManifest } from '../index.js';

const endpoint = 'https://updates.acme.test/v1/apps/acme/manifest';
const installationId = 'installation-0001';
const request = { endpoint, channel: 'production', platform: 'android', runtimeVersion: '1.0+2', currentId: 'r1.r5' } as const;
const manifest = { bundleUrl: 'https://cdn.acme.test/b', size: 4 } as UpdateManifest;
const asset = { path: 'a.png', url: 'https://cdn.acme.test/a', size: 4, sha256: '' };

function setup(answer: () => Response, id: Parameters<typeof createUpdateTransport>[0]['installationId'] = installationId) {
  const fetch = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) => answer());
  return { fetch, transport: createUpdateTransport({ installationId: id, fetch }) };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('check', () => {
  it('asks for the target with the installation id in a header, never in the address', async () => {
    const { fetch, transport } = setup(() => Response.json({ id: 'r2' }), async () => installationId);
    const { signal } = new AbortController();
    expect(await transport.check(request, signal)).toEqual({ id: 'r2' });
    expect(fetch.mock.calls).toEqual([[`${endpoint}?channel=production&platform=android&runtimeVersion=1.0%2B2&current=r1.r5`, { headers: { 'tupik-installation-id': installationId }, signal }]]);
  });

  it('is up to date with a 204, and fails with any other answer', async () => {
    expect(await setup(() => new Response(null, { status: 204 })).transport.check(request)).toBeNull();
    await expect(setup(() => new Response('', { status: 503 })).transport.check(request)).rejects.toThrow('503');
  });

  it('stops reading a manifest that is too large, before anything checks it', async () => {
    const MiB = 1024 * 1024;
    let pulled = 0;
    let cancelled = false;
    const endless = () => new Response(new ReadableStream({
      pull(controller) { pulled += 1; controller.enqueue(new Uint8Array(MiB)); },
      cancel() { cancelled = true; },
    }));
    await expect(setup(endless).transport.check(request)).rejects.toThrow(/manifest is larger/);
    expect(pulled).toBeLessThan(8);
    expect(cancelled).toBe(true);
    await expect(setup(() => new Response('{}', { headers: { 'content-length': String(4 * MiB + 1) } })).transport.check(request)).rejects.toThrow(/manifest is larger/);
    // The fetch of React Native has no stream.
    const plain = (size: number) => () => ({ ok: true, headers: new Headers(), arrayBuffer: async () => new TextEncoder().encode('1'.padEnd(size)).buffer }) as unknown as Response;
    await expect(setup(plain(4 * MiB + 1)).transport.check(request)).rejects.toThrow(/manifest is larger/);
    expect(await setup(plain(4 * MiB)).transport.check(request)).toBe(1);
  });

  it('takes the largest manifest the app accepts, and fails with one that is not JSON', async () => {
    const files = Array.from({ length: MAX_MANIFEST_ASSETS }, (_, index) => ({
      path: String(index).padEnd(512, 'x'), url: `https://updates.acme.test/v1/files/${'x'.repeat(400)}`, size: 1_000_000, sha256: 'a'.repeat(64),
    }));
    expect(await setup(() => Response.json({ id: 'ação', assets: files })).transport.check(request)).toEqual({ id: 'ação', assets: files });
    await expect(setup(() => new Response('<html>')).transport.check(request)).rejects.toThrow(SyntaxError);
  });

  it('takes memory for what arrives, and not for the largest manifest', async () => {
    const allocated: number[] = [];
    vi.stubGlobal('Uint8Array', new Proxy(Uint8Array, {
      construct(type, args: [number], target) {
        if (typeof args[0] === 'number') allocated.push(args[0]);
        return Reflect.construct(type, args, target) as object;
      },
    }));
    const arrives = (text: string, step: number) => () => {
      const bytes = new TextEncoder().encode(text);
      let sent = 0;
      return new Response(new ReadableStream({
        pull(controller) {
          if (sent >= bytes.length) return controller.close();
          controller.enqueue(bytes.slice(sent, sent + step));
          sent += step;
        },
      }));
    };
    expect(await setup(arrives('{"id":"r2"}', 4)).transport.check(request)).toEqual({ id: 'r2' });
    expect(Math.max(...allocated)).toBeLessThan(64 * 1024);
    allocated.length = 0;
    const id = 'x'.repeat(300_000);
    expect(await setup(arrives(JSON.stringify({ id }), 1000)).transport.check(request)).toEqual({ id });
    expect(Math.max(...allocated)).toBeLessThan(700_000);
    expect(allocated.length).toBeLessThan(10);
  });

  it('works where there is no TextDecoder, with the same limit', async () => {
    vi.stubGlobal('TextDecoder', undefined);
    const native = (text: string, headers: Record<string, string> = {}) => {
      const read = vi.fn(async () => text);
      return { read, transport: setup(() => ({ ok: true, headers: new Headers(headers), text: read }) as unknown as Response).transport };
    };
    expect(await native('{"id":"ação"}').transport.check(request)).toEqual({ id: 'ação' });
    expect(await native('1'.padEnd(MAX_MANIFEST_BYTES)).transport.check(request)).toBe(1);
    await expect(native('1'.padEnd(MAX_MANIFEST_BYTES + 1)).transport.check(request)).rejects.toThrow(/manifest is larger/);
    const announced = native('1', { 'content-length': String(MAX_MANIFEST_BYTES + 1) });
    await expect(announced.transport.check(request)).rejects.toThrow(/manifest is larger/);
    expect(announced.read).not.toHaveBeenCalled();
  });

  it.each(['', 'short', 'ana@acme.test-0001', 'x'.repeat(65)])('sends nothing with the installation id %j', async (id) => {
    const { fetch, transport } = setup(() => Response.json({}), id);
    await expect(transport.check(request)).rejects.toThrow(/installationId/);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('uses the global fetch by default', async () => {
    const global = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 204 }));
    expect(await createUpdateTransport({ installationId }).check(request)).toBeNull();
    expect(global).toHaveBeenCalledTimes(1);
  });
});

describe('downloads', () => {
  it('gives the bytes of the bundle and of an asset, whole or short', async () => {
    const { fetch, transport } = setup(() => new Response('abcd'));
    expect(new TextDecoder().decode(await transport.download(manifest))).toBe('abcd');
    expect(new TextDecoder().decode(await transport.downloadAsset(asset))).toBe('abcd');
    expect(fetch.mock.calls.map(([url]) => url)).toEqual([manifest.bundleUrl, asset.url]);
    expect(await setup(() => new Response('ab')).transport.download(manifest)).toHaveLength(2);
  });

  it('stops at the signed size, announced or not', async () => {
    let pulled = 0;
    let cancelled = false;
    const endless = () => new Response(new ReadableStream({
      pull(controller) { pulled += 1; controller.enqueue(new Uint8Array(3)); },
      cancel() { cancelled = true; },
    }));
    await expect(setup(endless).transport.download(manifest)).rejects.toThrow(/larger/);
    expect(pulled).toBeLessThan(5);
    expect(cancelled).toBe(true);
    await expect(setup(() => new Response('abcd', { headers: { 'content-length': '5' } })).transport.download(manifest)).rejects.toThrow(/larger/);
  });

  it('works with a fetch that has no stream, as the one of React Native', async () => {
    const plain = (text: string) => () => ({ ok: true, headers: new Headers(), arrayBuffer: async () => new TextEncoder().encode(text).buffer }) as unknown as Response;
    expect(await setup(plain('abcd')).transport.download(manifest)).toHaveLength(4);
    await expect(setup(plain('abcde')).transport.download(manifest)).rejects.toThrow(/larger/);
  });

  it('fails when the file is not there', async () => {
    await expect(setup(() => new Response('', { status: 404 })).transport.downloadAsset(asset)).rejects.toThrow('404');
  });
});

describe('report', () => {
  const installed = { endpoint, channel: 'production', platform: 'ios', runtimeVersion: '1', updateId: 'built-in' } as const;

  it('tells the server what is running, and nothing else', async () => {
    const { fetch, transport } = setup(() => new Response(null, { status: 204 }));
    await transport.report(installed);
    const [url, init] = fetch.mock.calls[0] ?? [];
    expect([url, init?.method]).toEqual(['https://updates.acme.test/v1/apps/acme/installs', 'POST']);
    expect(init?.headers).toEqual({ 'content-type': 'application/json', 'tupik-installation-id': installationId });
    expect(JSON.parse(String(init?.body))).toEqual({ channel: 'production', platform: 'ios', runtimeVersion: '1', updateId: 'built-in' });
  });

  it('fails with another address or an error of the server', async () => {
    await expect(setup(() => new Response(null, { status: 204 })).transport.report({ ...installed, endpoint: 'https://updates.acme.test/' })).rejects.toThrow(/manifest/);
    await expect(setup(() => new Response(null, { status: 500 })).transport.report(installed)).rejects.toThrow('500');
  });
});
