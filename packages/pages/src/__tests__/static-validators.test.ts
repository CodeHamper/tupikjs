import { createServer } from 'node:http';
import type { Server } from 'node:http';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AddressInfo } from 'node:net';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { withStatic } from '../node.js';
import { toWebRequest, writeWebResponse } from '../node-http.js';

const SECURITY = { 'Content-Security-Policy': "default-src 'self'", 'X-Content-Type-Options': 'nosniff' };
const fallback = { fetch: async () => new Response('app', { status: 404 }) };

let base: string;
let dir: string;
let server: Server | undefined;

/** A real HTTP server in front of `withStatic`, so the answers go through Node's own response writer. */
async function listen(handler: { fetch(request: Request): Promise<Response> }): Promise<string> {
  server = createServer((req, res) => {
    void handler.fetch(toWebRequest(req)).then((response) => writeWebResponse(res, response));
  });
  await new Promise<void>((done) => server!.listen(0, '127.0.0.1', done));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

afterEach(async () => {
  await new Promise<void>((done) => (server ? server.close(() => done()) : done()));
  server = undefined;
});

beforeAll(async () => {
  base = await mkdtemp(join(tmpdir(), 'tupik-pages-validators-'));
  dir = join(base, 'client');
  await mkdir(join(dir, 'assets'), { recursive: true });
  await mkdir(join(dir, 'about'), { recursive: true });
  await writeFile(join(dir, 'index.html'), '<h1>Home</h1>');
  await writeFile(join(dir, 'about', 'index.html'), '<h1>About</h1>');
  await writeFile(join(dir, 'assets', 'app.js'), 'console.log(1)');
  await writeFile(join(dir, 'robots.txt'), 'ok');
  await writeFile(
    join(dir, '_headers'),
    ["/*", "  Content-Security-Policy: default-src 'self'", '  X-Content-Type-Options: nosniff', '  Speculation-Rules: "/speculation-rules.json"', '', '/assets/*', '  X-Frame-Options: DENY', ''].join('\n'),
  );
});

afterAll(async () => {
  await rm(base, { recursive: true, force: true });
});

const etagOf = (response: Response): string => response.headers.get('etag') ?? '';

describe('withStatic answers the headers of the static build', () => {
  it('applies the _headers file of the build to every static file, HTML included', async () => {
    const origin = await listen(withStatic(fallback, { dir }));
    for (const path of ['/', '/about/', '/robots.txt', '/assets/app.js']) {
      const response = await fetch(origin + path);
      expect(response.status, path).toBe(200);
      expect(response.headers.get('content-security-policy'), path).toBe("default-src 'self'");
      expect(response.headers.get('speculation-rules'), path).toBe('"/speculation-rules.json"');
    }
  });

  it('applies the header rules that match a path only', async () => {
    const origin = await listen(withStatic(fallback, { dir }));
    expect((await fetch(origin + '/assets/app.js')).headers.get('x-frame-options')).toBe('DENY');
    expect((await fetch(origin + '/robots.txt')).headers.get('x-frame-options')).toBeNull();
  });

  it('takes the headers from the headers option instead of the file when it is given', async () => {
    const origin = await listen(withStatic(fallback, { dir, headers: { 'Content-Security-Policy': "default-src 'none'" } }));
    const response = await fetch(origin + '/about/');
    expect(response.headers.get('content-security-policy')).toBe("default-src 'none'");
    expect(response.headers.get('speculation-rules')).toBeNull();
  });

  it('sends no security header when the option is an empty object', async () => {
    const origin = await listen(withStatic(fallback, { dir, headers: {} }));
    expect((await fetch(origin + '/about/')).headers.get('content-security-policy')).toBeNull();
  });

  it('refuses an invalid headers option when it is created, with the header name', () => {
    expect(() => withStatic(fallback, { dir, headers: { 'Content Security Policy': 'x' } })).toThrow(/"Content Security Policy"/);
    expect(() => withStatic(fallback, { dir, headers: { 'X-Bad': 'a\r\nSet-Cookie: x=1' } })).toThrow(/"X-Bad"/);
  });

  it('does not add the headers to the answers of the app', async () => {
    const origin = await listen(withStatic(fallback, { dir }));
    const response = await fetch(origin + '/missing');
    expect(response.status).toBe(404);
    expect(response.headers.get('content-security-policy')).toBeNull();
  });

  it('keeps the cache rules: hashed assets immutable, everything else no-cache', async () => {
    const origin = await listen(withStatic(fallback, { dir }));
    expect((await fetch(origin + '/assets/app.js')).headers.get('cache-control')).toBe('public, max-age=31536000, immutable');
    expect((await fetch(origin + '/about/')).headers.get('cache-control')).toBe('no-cache');
  });
});

describe('withStatic validators (ETag and If-None-Match)', () => {
  it('sends a strong ETag that is the same for the same bytes, and differs for other bytes', async () => {
    const origin = await listen(withStatic(fallback, { dir }));
    const first = await fetch(origin + '/robots.txt');
    expect(etagOf(first)).toMatch(/^"[0-9a-f]{32}"$/);
    expect(etagOf(await fetch(origin + '/robots.txt'))).toBe(etagOf(first));
    expect(etagOf(await fetch(origin + '/about/'))).not.toBe(etagOf(first));
  });

  it('answers 304 without a body when If-None-Match carries the current ETag', async () => {
    const origin = await listen(withStatic(fallback, { dir }));
    const etag = etagOf(await fetch(origin + '/about/'));
    const response = await fetch(origin + '/about/', { headers: { 'if-none-match': etag } });
    expect(response.status).toBe(304);
    expect(await response.text()).toBe('');
    expect(etagOf(response)).toBe(etag);
    expect(response.headers.get('cache-control')).toBe('no-cache');
    expect(response.headers.get('vary')).toBe('accept-encoding');
    expect(response.headers.get('content-security-policy')).toBe("default-src 'self'");
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    expect(response.headers.get('content-type')).toBeNull();
  });

  it('answers 304 to HEAD too', async () => {
    const origin = await listen(withStatic(fallback, { dir }));
    const etag = etagOf(await fetch(origin + '/robots.txt'));
    const response = await fetch(origin + '/robots.txt', { method: 'HEAD', headers: { 'if-none-match': etag } });
    expect(response.status).toBe(304);
    expect(await response.text()).toBe('');
  });

  it('answers 200 with the body when the ETag does not match', async () => {
    const origin = await listen(withStatic(fallback, { dir }));
    const response = await fetch(origin + '/robots.txt', { headers: { 'if-none-match': '"0000"' } });
    expect(response.status).toBe(200);
    expect(await response.text()).toBe('ok');
  });

  it('matches one entry of a list, and a weak entry too (weak comparison)', async () => {
    const origin = await listen(withStatic(fallback, { dir }));
    const etag = etagOf(await fetch(origin + '/robots.txt'));
    const bare = etag.slice(1, -1);
    const lists = [`"0000", ${etag}`, `W/${etag}`, `"0000",W/"${bare}" , "1111"`, `${etag}`];
    for (const list of lists) {
      expect((await fetch(origin + '/robots.txt', { headers: { 'if-none-match': list } })).status, list).toBe(304);
    }
  });

  it('answers 304 to * for a file that exists', async () => {
    const origin = await listen(withStatic(fallback, { dir }));
    expect((await fetch(origin + '/robots.txt', { headers: { 'if-none-match': '*' } })).status).toBe(304);
  });

  it('does not match an ETag that only contains the same characters in another order', async () => {
    const origin = await listen(withStatic(fallback, { dir }));
    const etag = etagOf(await fetch(origin + '/robots.txt'));
    const reversed = `"${etag.slice(1, -1).split('').reverse().join('')}"`;
    expect((await fetch(origin + '/robots.txt', { headers: { 'if-none-match': reversed } })).status).toBe(200);
  });

  it('gives a changed file a new ETag once its size or modification time changes', async () => {
    const origin = await listen(withStatic(fallback, { dir }));
    const before = etagOf(await fetch(origin + '/about/'));
    await writeFile(join(dir, 'about', 'index.html'), '<h1>About us</h1>');
    const after = await fetch(origin + '/about/');
    expect(etagOf(after)).not.toBe(before);
    expect(await after.text()).toBe('<h1>About us</h1>');
    await writeFile(join(dir, 'about', 'index.html'), '<h1>About</h1>');
  });

  it('does not change the traversal protection', async () => {
    const origin = await listen(withStatic(fallback, { dir }));
    const response = await fetch(origin + '/assets/..%2f..%2findex.html');
    expect(await response.text()).toBe('app');
  });

  it('keeps Range out of the picture: a range request gets the whole file with its ETag', async () => {
    const origin = await listen(withStatic(fallback, { dir }));
    const response = await fetch(origin + '/robots.txt', { headers: { range: 'bytes=0-0' } });
    expect(response.status).toBe(200);
    expect(await response.text()).toBe('ok');
    expect(etagOf(response)).toMatch(/^"/);
  });
});

describe('the _headers reader', () => {
  it('reads the path rules and their headers in file order, skipping comments and lines it cannot use', async () => {
    const { parseHeadersFile, headersFor } = await import('../headers.js');
    const rules = parseHeadersFile(
      [
        '# comment',
        '/*',
        "  Content-Security-Policy: default-src 'self'; img-src https://cdn.example.test",
        '  ! X-Powered-By',
        '  Bad Name: x',
        '  X-Empty:',
        '/assets/*',
        '  Cache-Control: public, max-age=60',
        '/:id/page',
        '  X-Placeholder: yes',
        '/a*b',
        '  X-Middle: yes',
        '/about',
        '  X-Exact: yes',
        '',
      ].join('\r\n'),
    );
    expect(headersFor(rules, '/about').map(({ name }) => name)).toEqual(['Content-Security-Policy', 'X-Empty', 'X-Exact']);
    expect(headersFor(rules, '/assets/app.js').map(({ name, value }) => `${name}=${value}`)).toContain('Cache-Control=public, max-age=60');
    expect(headersFor(rules, '/assets/app.js').find(({ name }) => name === 'Content-Security-Policy')?.value).toBe(
      "default-src 'self'; img-src https://cdn.example.test",
    );
    expect(headersFor(rules, '/:id/page').map(({ name }) => name)).toEqual(['Content-Security-Policy', 'X-Empty']);
    expect(headersFor(rules, '/aXb')).toHaveLength(2);
  });

  it('sends no header for a folder without a _headers file', async () => {
    const plain = join(base, 'plain');
    await mkdir(plain, { recursive: true });
    await writeFile(join(plain, 'robots.txt'), 'ok');
    const response = await withStatic(fallback, { dir: plain }).fetch(new Request('http://localhost/robots.txt'));
    expect(response.status).toBe(200);
    expect(response.headers.get('content-security-policy')).toBeNull();
    expect(response.headers.get('etag')).toMatch(/^"/);
  });
});

describe('one headers list for both sides', () => {
  it('sends on the static server the headers that the build writes to _headers', async () => {
    const { headersFile, validateHeaders } = await import('../headers.js');
    const list = validateHeaders({ 'Content-Security-Policy': "default-src 'self'", 'Permissions-Policy': 'camera=()' });
    const synced = join(base, 'synced');
    await mkdir(synced, { recursive: true });
    await writeFile(join(synced, 'page.html'), '<h1>Page</h1>');
    await writeFile(join(synced, '_headers'), headersFile(list).body);
    const origin = await listen(withStatic(fallback, { dir: synced }));
    const response = await fetch(origin + '/page.html');
    expect(response.headers.get('content-security-policy')).toBe("default-src 'self'");
    expect(response.headers.get('permissions-policy')).toBe('camera=()');
  });
});

describe('a _headers that cannot be read', () => {
  it('fails the request instead of sending the files without their security headers', async () => {
    const broken = join(base, 'broken');
    await mkdir(join(broken, '_headers'), { recursive: true });
    await writeFile(join(broken, 'robots.txt'), 'ok');
    await expect(withStatic(fallback, { dir: broken }).fetch(new Request('http://localhost/robots.txt'))).rejects.toThrow();
  });
});
