import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { withStatic } from '../node.js';

let base: string;
let dir: string;
const fallback = { fetch: async (request: Request) => new Response('app ' + new URL(request.url).pathname, { status: 404 }) };

beforeAll(async () => {
  base = await mkdtemp(join(tmpdir(), 'tupik-pages-static-'));
  dir = join(base, 'client');
  await mkdir(join(dir, 'assets'), { recursive: true });
  await writeFile(join(dir, 'assets', 'app.js'), 'console.log(1)');
  await writeFile(join(dir, 'robots.txt'), 'ok');
  await mkdir(join(dir, 'about'), { recursive: true });
  await writeFile(join(dir, 'about', 'index.html'), '<h1>About</h1>');
  await writeFile(join(base, 'secret.txt'), 'OUTSIDE');
  await symlink(join(base, 'secret.txt'), join(dir, 'link.txt'));
});

afterAll(async () => {
  await rm(base, { recursive: true, force: true });
});

const get = (path: string, method = 'GET') => withStatic(fallback, { dir }).fetch(new Request('http://localhost' + path, { method }));

describe('withStatic', () => {
  it('serves hashed assets as immutable and other files as no-cache, with nosniff', async () => {
    const asset = await get('/assets/app.js');
    expect(asset.status).toBe(200);
    expect(asset.headers.get('content-type')).toBe('text/javascript; charset=utf-8');
    expect(asset.headers.get('cache-control')).toContain('immutable');
    expect(asset.headers.get('x-content-type-options')).toBe('nosniff');
    expect(await asset.text()).toBe('console.log(1)');
    expect((await get('/robots.txt')).headers.get('cache-control')).toBe('no-cache');
  });

  it('answers HEAD without a body', async () => {
    const head = await get('/robots.txt', 'HEAD');
    expect(head.headers.get('content-length')).toBe('2');
    expect(await head.text()).toBe('');
  });

  it('falls back to the app for missing files, directories, other methods and traversal', async () => {
    for (const path of ['/missing.js', '/assets', '/%2e%2e/secret.txt', '/assets/..%2f..%2fsecret.txt', '/%00']) {
      expect(await (await get(path)).text()).toMatch(/^app /);
    }
    expect((await get('/robots.txt', 'POST')).status).toBe(404);
  });

  it('does not follow a symlink that leaves the folder', async () => {
    expect(await (await get('/link.txt')).text()).toBe('app /link.txt');
  });

  it('serves under a prefix only', async () => {
    const app = withStatic(fallback, { dir, prefix: '/static/' });
    expect(await (await app.fetch(new Request('http://localhost/static/robots.txt'))).text()).toBe('ok');
    expect(await (await app.fetch(new Request('http://localhost/robots.txt'))).text()).toBe('app /robots.txt');
  });

  it('serves a prerendered page written as <path>.html, without a trailing slash', async () => {
    await writeFile(join(dir, 'pricing.html'), '<h1>Pricing</h1>');
    const page = await get('/pricing');
    expect(page.headers.get('content-type')).toBe('text/html; charset=utf-8');
    expect(await page.text()).toBe('<h1>Pricing</h1>');
    expect(await (await get('/about')).text()).toBe('<h1>About</h1>');
  });

  it('prefers <path>.html over <path>/index.html when both exist', async () => {
    await writeFile(join(dir, 'about.html'), '<h1>File About</h1>');
    expect(await (await get('/about')).text()).toBe('<h1>File About</h1>');
    await rm(join(dir, 'about.html'));
  });

  it('serves the index.html of a folder, the prerendered page', async () => {
    const page = await get('/about');
    expect(page.status).toBe(200);
    expect(page.headers.get('content-type')).toBe('text/html; charset=utf-8');
    expect(await page.text()).toBe('<h1>About</h1>');
    expect(await (await get('/about/')).text()).toBe('<h1>About</h1>');
  });
});
