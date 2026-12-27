import { createHash, createHmac } from 'node:crypto';
import { convertV4MiniflareOptions, Miniflare } from 'miniflare';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createMemoryAssetStore, createR2AssetStore, createS3AssetStore } from '../index.js';
import type { AssetStore, R2BucketLike, S3AssetStoreOptions } from '../index.js';
import { bytes, START } from './support.js';

const sha256 = (data: Uint8Array | string): string => createHash('sha256').update(data).digest('hex');
const credentials = { accessKeyId: 'AKID', secretAccessKey: 'secret/key+1' };

/** A storage that checks every signature on its own, with the crypto of Node.js. */
function fakeS3(secret = credentials.secretAccessKey) {
  const files = new Map<string, Uint8Array>();
  const seen: Request[] = [];
  const fetch: typeof globalThis.fetch = async (input, init) => {
    const request = new Request(input as URL, init);
    seen.push(request.clone());
    const url = new URL(request.url);
    const body = new Uint8Array(await request.arrayBuffer());
    const [, id, scope = '', names = '', signature] = /^AWS4-HMAC-SHA256 Credential=([^/]+)\/([^,]+), SignedHeaders=([^,]+), Signature=(\w+)$/.exec(request.headers.get('authorization') ?? '') ?? [];
    const [date = '', region = ''] = scope.split('/');
    const headers = names.split(';').map((name) => `${name}:${name === 'host' ? url.host : request.headers.get(name)}`);
    const canonical = [request.method, url.pathname, '', ...headers, '', names, request.headers.get('x-amz-content-sha256')].join('\n');
    const key = [date, region, 's3', 'aws4_request'].reduce<Buffer | string>((from, part) => createHmac('sha256', from).update(part).digest(), `AWS4${secret}`);
    const expected = createHmac('sha256', key).update(['AWS4-HMAC-SHA256', request.headers.get('x-amz-date'), scope, sha256(canonical)].join('\n')).digest('hex');
    if (id !== 'AKID' || signature !== expected || request.headers.get('x-amz-content-sha256') !== sha256(body)) return new Response('denied', { status: 403 });
    const file = files.get(url.pathname);
    if (request.method === 'PUT') files.set(url.pathname, body);
    else if (request.method === 'DELETE') return new Response(null, { status: files.delete(url.pathname) ? 204 : 404 });
    else if (file === undefined) return new Response('no such key', { status: 404 });
    else return new Response(request.method === 'HEAD' ? null : (file as Uint8Array<ArrayBuffer>), { headers: { 'content-length': String(file.byteLength) } });
    return new Response(null);
  };
  return { fetch, files, seen };
}

const s3 = (fetch: typeof globalThis.fetch, extra: Partial<S3AssetStoreOptions> = {}) =>
  createS3AssetStore({ endpoint: 'https://s3.test/', region: 'auto', bucket: 'updates', folder: 'ota/', credentials, fetch, now: () => START, ...extra });

const backends: Record<string, () => Promise<{ store: AssetStore; close(): Promise<void> }>> = {
  memory: async () => ({ store: createMemoryAssetStore(), close: async () => undefined }),
  S3: async () => ({ store: s3(fakeS3().fetch), close: async () => undefined }),
  'R2 on workerd': async () => {
    const runtime = new Miniflare(convertV4MiniflareOptions({ modules: true, script: 'export default { fetch: () => new Response(null) }', r2Buckets: ['FILES'] }));
    // The proxy of Miniflare has the methods of the binding; its streams are the ones of Node.js.
    const bucket = (await runtime.getR2Bucket('FILES')) as unknown as R2BucketLike;
    return { store: createR2AssetStore(bucket, { folder: 'ota/' }), close: () => runtime.dispose() };
  },
};

describe.each(Object.entries(backends))('AssetStore: %s', (_name, open) => {
  let backend: Awaited<ReturnType<typeof open>>;
  beforeAll(async () => { backend = await open(); }, 60_000);
  afterAll(() => backend?.close());

  it('puts, gets, measures and deletes a file', async () => {
    const { store } = backend;
    const content = bytes('console.log(1)');
    const file = { sha256: sha256(content), size: content.byteLength };
    const key = `acme/production/r1/${file.sha256}`;
    expect(await store.head(key)).toBeUndefined();
    expect(await store.get(key)).toBeUndefined();
    await store.put(key, content, file);
    await store.put(key, content, file);
    expect(await store.head(key)).toEqual({ size: file.size });
    const stored = await store.get(key);
    expect(stored?.size).toBe(file.size);
    expect(await new Response(stored?.body as BodyInit).text()).toBe('console.log(1)');
    await store.delete(key);
    await store.delete(key);
    expect(await store.head(key)).toBeUndefined();
  });
});

describe('createS3AssetStore', () => {
  const file = { sha256: sha256('x'), size: 1 };

  it('writes under the folder of the bucket, and signs a session token', async () => {
    const storage = fakeS3();
    await s3(storage.fetch, { credentials: async () => ({ ...credentials, sessionToken: 'temporary' }) }).put('a/b', bytes('x'), file);
    expect([...storage.files.keys()]).toEqual(['/updates/ota/a/b']);
    expect(storage.seen[0]?.headers.get('x-amz-security-token')).toBe('temporary');
    expect(storage.seen[0]?.headers.get('authorization')).toContain('x-amz-security-token');
  });

  it('fails, instead of saying the file is absent, when the storage refuses or breaks', async () => {
    const refused = s3(fakeS3('another secret').fetch);
    await expect(refused.head('a')).rejects.toThrow('403 to HEAD');
    await expect(refused.get('a')).rejects.toThrow('403 to GET');
    await expect(refused.put('a', bytes('x'), file)).rejects.toThrow('403 to PUT');
    await expect(refused.delete('a')).rejects.toThrow('403 to DELETE');
    await expect(s3(async () => new Response(null)).head('a')).rejects.toThrow('content-length');
  });

  it('gives up on a storage that does not answer, but not on a file that is being read', async () => {
    const signals: AbortSignal[] = [];
    const stuck: typeof fetch = (_input, init) => new Promise((_resolve, reject) => {
      const signal = init?.signal as AbortSignal;
      signals.push(signal);
      signal.addEventListener('abort', () => reject(signal.reason as Error));
    });
    await expect(s3(stuck, { timeoutMs: 20 }).head('a')).rejects.toThrow('did not answer HEAD in 20 ms');
    await expect(s3(stuck, { timeoutMs: 20 }).put('a', bytes('x'), file)).rejects.toThrow('did not answer PUT');
    const slow: typeof fetch = async (_input, init) => { signals.push(init?.signal as AbortSignal); return new Response('x', { headers: { 'content-length': '1' } }); };
    await s3(slow, { timeoutMs: 20 }).get('a');
    await new Promise((resolve) => { setTimeout(resolve, 60); });
    expect(signals.map(({ aborted }) => aborted)).toEqual([true, true, false]);
    expect(() => s3(stuck, { timeoutMs: 0 })).toThrow(/createS3AssetStore: timeoutMs/);
  });

  it('uses the global fetch and clock by default, and refuses a name that would need an escape', async () => {
    const global = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { headers: { 'content-length': '0' } }));
    const store = createS3AssetStore({ endpoint: 'https://s3.test', region: 'auto', bucket: 'updates', credentials });
    expect(await store.get('a')).toEqual({ size: 0, body: new Uint8Array(0) });
    expect(String(global.mock.calls[0]?.[0])).toBe('https://s3.test/updates/a');
    global.mockRestore();
    expect(() => s3(fetch, { bucket: 'a b' })).toThrow(/bucket/);
    expect(() => s3(fetch, { folder: 'ação/' })).toThrow(/folder/);
  });
});
