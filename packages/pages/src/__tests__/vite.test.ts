import { mkdir, mkdtemp, readdir, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'vite';
import type { Plugin, ResolvedConfig, UserConfig, ViteDevServer } from 'vite';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { tupikPages } from '../vite.js';

const VIRTUAL_ID = 'virtual:tupik-pages/assets';
const RESOLVED_ID = '\0' + VIRTUAL_ID;

let root: string;

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), 'tupik-pages-vite-'));
});

afterAll(async () => {
  await rm(root, { recursive: true, force: true });
});

/** Calls a plugin hook as Vite would, ignoring the `this` context the hooks below do not use. */
function call<K extends keyof Plugin>(plugin: Plugin, hook: K, ...args: unknown[]): unknown {
  const value = plugin[hook] as unknown;
  const fn = (typeof value === 'function' ? value : (value as { handler: unknown }).handler) as (...a: unknown[]) => unknown;
  return fn.apply({}, args);
}

/** A plugin already through `configResolved` for the given command, root and base. */
function resolved(options: Parameters<typeof tupikPages>[0], command: 'serve' | 'build', base = '/'): Plugin {
  const [plugin] = tupikPages(options);
  call(plugin!, 'configResolved', { root, base, command } as Partial<ResolvedConfig>);
  return plugin!;
}

async function writeManifest(outDir: string, manifest: unknown): Promise<void> {
  const dir = join(root, outDir, 'client', '.vite');
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, 'manifest.json'), JSON.stringify(manifest));
}

describe('tupikPages config', () => {
  it('sets a custom app type, Preact JSX and the client and server outputs', () => {
    const [plugin] = tupikPages({ outDir: 'out', server: 'app/server.ts', client: 'app/client.ts' });
    const config = call(plugin!, 'config', {}, { command: 'build', mode: 'production' }) as UserConfig;
    expect(config.appType).toBe('custom');
    expect(config.resolve?.dedupe).toEqual(['preact']);
    expect(config.environments?.['client']?.build?.outDir).toBe('out/client');
    expect(config.environments?.['client']?.build?.rollupOptions?.input).toBe('app/client.ts');
    expect(config.environments?.['ssr']?.build?.outDir).toBe('out/server');
    expect(config.environments?.['ssr']?.resolve).toBeUndefined();
  });

  it('adds no alias by default', () => {
    for (const options of [undefined, {}, { reactCompat: false }]) {
      const [plugin] = tupikPages(options);
      const config = call(plugin!, 'config', {}, { command: 'build', mode: 'production' }) as UserConfig;
      expect(config.resolve).toEqual({ dedupe: ['preact'] });
    }
  });

  it('aliases react, react-dom and the JSX runtimes to preact/compat with reactCompat', async () => {
    const [plugin] = tupikPages({ reactCompat: true });
    const config = call(plugin!, 'config', {}, { command: 'build', mode: 'production' }) as UserConfig;
    const alias = config.resolve?.alias as { find: RegExp; replacement: string }[];
    const resolve = (id: string): string => alias.find((entry) => entry.find.test(id))?.replacement ?? id;

    expect(config.resolve?.dedupe).toEqual(['preact']);
    expect(resolve('react')).toBe('preact/compat');
    expect(resolve('react-dom')).toBe('preact/compat');
    expect(resolve('react-dom/client')).toBe('preact/compat/client');
    expect(resolve('react-dom/server')).toBe('preact/compat/server');
    expect(resolve('react-dom/test-utils')).toBe('preact/test-utils');
    expect(resolve('react/jsx-runtime')).toBe('preact/compat/jsx-runtime');
    expect(resolve('react/jsx-dev-runtime')).toBe('preact/compat/jsx-dev-runtime');
    // Exact ids only: a package that merely starts with "react" keeps its name.
    expect(resolve('react-router')).toBe('react-router');
    expect(resolve('react-dom/profiling')).toBe('react-dom/profiling');
    expect(resolve('preact/compat')).toBe('preact/compat');
    expect(resolve('@scope/react')).toBe('@scope/react');

    // Every replacement is a real entry of the installed preact.
    const { default: preact } = (await import('preact/package.json', { with: { type: 'json' } })) as { default: { exports: Record<string, unknown> } };
    for (const entry of alias) expect(Object.keys(preact.exports)).toContain(entry.replacement.replace(/^preact/, '.'));
  });

  it('bundles everything with worker conditions for the workers target', () => {
    const [plugin] = tupikPages({ target: 'workers' });
    const config = call(plugin!, 'config', {}, { command: 'build', mode: 'production' }) as UserConfig;
    expect(config.environments?.['ssr']?.resolve?.noExternal).toBe(true);
    expect(config.environments?.['ssr']?.resolve?.conditions).toContain('workerd');
  });

  it('builds the client before the server and fails without both environments', async () => {
    const [plugin] = tupikPages({ prerender: false });
    const config = call(plugin!, 'config', {}, { command: 'build', mode: 'production' }) as UserConfig;
    const order: string[] = [];
    const client = { name: 'client' };
    const ssr = { name: 'ssr' };
    const build = vi.fn(async (env: { name: string }) => void order.push(env.name));
    await config.builder?.buildApp?.({ environments: { client, ssr }, build } as never);
    expect(order).toEqual(['client', 'ssr']);
    await expect(config.builder?.buildApp?.({ environments: { client }, build } as never)).rejects.toThrow(/no client or ssr/);
  });
});

describe('prerender after the build', () => {
  it('writes the pages the server bundle registered into the client folder', async () => {
    const plugin = resolved({ outDir: 'pre' }, 'build');
    const config = call(plugin, 'config', {}, { command: 'build', mode: 'production' }) as UserConfig;
    await mkdir(join(root, 'pre', 'server'), { recursive: true });
    await writeFile(
      join(root, 'pre', 'server', 'server.mjs'),
      `const key = Symbol.for('tupik.pages.prerender');
(globalThis[key] ??= []).push(async () => ['/', '/about']);
export default { fetch: (request) => new Response('<h1>' + new URL(request.url).pathname + '</h1>', { headers: { 'content-type': 'text/html' } }) };`,
    );
    const info = vi.fn();
    const environments = { client: { name: 'client' }, ssr: { name: 'ssr', config: { logger: { info } } } };
    await config.builder?.buildApp?.({ environments, build: vi.fn() } as never);
    const { readFile } = await import('node:fs/promises');
    expect(await readFile(join(root, 'pre', 'client', 'index.html'), 'utf8')).toBe('<h1>/</h1>');
    expect(await readFile(join(root, 'pre', 'client', 'about', 'index.html'), 'utf8')).toBe('<h1>/about</h1>');
    expect(info).toHaveBeenCalledWith('tupik-pages: prerendered 2 pages');
  });

  it('refuses to write a page through a symbolic link that leads outside the output', async () => {
    const plugin = resolved({ outDir: 'pre-link' }, 'build');
    const config = call(plugin, 'config', {}, { command: 'build', mode: 'production' }) as UserConfig;
    await mkdir(join(root, 'pre-link', 'server'), { recursive: true });
    await writeFile(
      join(root, 'pre-link', 'server', 'server.mjs'),
      `(globalThis[Symbol.for('tupik.pages.prerender')] ??= []).push(async () => ['/about']);
export default { fetch: (request) => new Response('<h1>about</h1>', { headers: { 'content-type': 'text/html' } }) };`,
    );
    const outside = await mkdtemp(join(tmpdir(), 'tupik-pages-outside-'));
    await mkdir(join(root, 'pre-link', 'client'), { recursive: true });
    await symlink(outside, join(root, 'pre-link', 'client', 'about'));
    const environments = { client: { name: 'client' }, ssr: { name: 'ssr', config: { logger: { info: vi.fn() } } } };
    try {
      await expect(config.builder?.buildApp?.({ environments, build: vi.fn() } as never)).rejects.toThrow(/symbolic link/);
      expect(await readdir(outside)).toEqual([]);
    } finally {
      await rm(outside, { recursive: true, force: true });
    }
  });

  it('writes assets as bytes and the _404 page as 404.html', async () => {
    const plugin = resolved({ outDir: 'pre-assets' }, 'build');
    const config = call(plugin, 'config', {}, { command: 'build', mode: 'production' }) as UserConfig;
    await mkdir(join(root, 'pre-assets', 'server'), { recursive: true });
    await writeFile(
      join(root, 'pre-assets', 'server', 'server.mjs'),
      `const key = Symbol.for('tupik.pages.prerender');
(globalThis[key] ??= []).push(async () => ['/llms.txt', '/og/home.png']);
globalThis[Symbol.for('tupik.pages.notFound')] = { value: true };
export default { fetch: (request) => {
  const path = new URL(request.url).pathname;
  if (path === '/llms.txt') return new Response('hello', { headers: { 'content-type': 'text/plain' } });
  if (path === '/og/home.png') return new Response(new Uint8Array([137, 80, 78, 71]), { headers: { 'content-type': 'image/png' } });
  return new Response('<h1>lost</h1>', { status: 404, headers: { 'content-type': 'text/html' } });
} };`,
    );
    const info = vi.fn();
    const environments = { client: { name: 'client' }, ssr: { name: 'ssr', config: { logger: { info } } } };
    await config.builder?.buildApp?.({ environments, build: vi.fn() } as never);

    expect(await readFile(join(root, 'pre-assets', 'client', 'llms.txt'), 'utf8')).toBe('hello');
    expect(await readFile(join(root, 'pre-assets', 'client', 'og', 'home.png'))).toEqual(Buffer.from([137, 80, 78, 71]));
    expect(await readFile(join(root, 'pre-assets', 'client', '404.html'), 'utf8')).toBe('<h1>lost</h1>');
    expect(info).toHaveBeenCalledWith('tupik-pages: prerendered 3 pages');
  });

  it('writes the build files registered by the server entry, such as _redirects and sitemap.xml', async () => {
    const plugin = resolved({ outDir: 'pre-site' }, 'build');
    const config = call(plugin, 'config', {}, { command: 'build', mode: 'production' }) as UserConfig;
    await mkdir(join(root, 'pre-site', 'server'), { recursive: true });
    await writeFile(
      join(root, 'pre-site', 'server', 'server.mjs'),
      `const prerender = Symbol.for('tupik.pages.prerender');
(globalThis[prerender] ??= []).push(async () => ['/', '/about', '/llms.txt']);
const build = Symbol.for('tupik.pages.buildFiles');
(globalThis[build] ??= []).push(() => [{ path: '/_redirects', file: '_redirects', body: '/old /new 308\\n', contentType: 'text/plain' }]);
(globalThis[build] ??= []).push((pages) => [{
  path: '/sitemap.xml',
  file: 'sitemap.xml',
  body: pages.filter((page) => page.file.endsWith('index.html')).map((page) => page.path).join(','),
  contentType: 'application/xml',
}]);
export default { fetch: (request) => {
  const path = new URL(request.url).pathname;
  return path === '/llms.txt'
    ? new Response('hello', { headers: { 'content-type': 'text/plain' } })
    : new Response('<h1>' + path + '</h1>', { headers: { 'content-type': 'text/html' } });
} };`,
    );
    const info = vi.fn();
    const environments = { client: { name: 'client' }, ssr: { name: 'ssr', config: { logger: { info } } } };
    await config.builder?.buildApp?.({ environments, build: vi.fn() } as never);

    expect(await readFile(join(root, 'pre-site', 'client', '_redirects'), 'utf8')).toBe('/old /new 308\n');
    expect(await readFile(join(root, 'pre-site', 'client', 'sitemap.xml'), 'utf8')).toBe('/,/about');
    expect(info).toHaveBeenCalledWith('tupik-pages: prerendered 5 pages');
  });

  it('writes about.html, not about/index.html, when the server bundle registered the file layout', async () => {
    const plugin = resolved({ outDir: 'pre-file' }, 'build');
    const config = call(plugin, 'config', {}, { command: 'build', mode: 'production' }) as UserConfig;
    await mkdir(join(root, 'pre-file', 'server'), { recursive: true });
    await writeFile(
      join(root, 'pre-file', 'server', 'server.mjs'),
      `(globalThis[Symbol.for('tupik.pages.htmlFiles')] = { value: 'file' });
(globalThis[Symbol.for('tupik.pages.prerender')] ??= []).push(async () => ['/', '/about']);
export default { fetch: (request) => new Response('<h1>' + new URL(request.url).pathname + '</h1>', { headers: { 'content-type': 'text/html' } }) };`,
    );
    const environments = { client: { name: 'client' }, ssr: { name: 'ssr', config: { logger: { info: vi.fn() } } } };
    await config.builder?.buildApp?.({ environments, build: vi.fn() } as never);

    expect(await readFile(join(root, 'pre-file', 'client', 'about.html'), 'utf8')).toBe('<h1>/about</h1>');
    expect(await readFile(join(root, 'pre-file', 'client', 'index.html'), 'utf8')).toBe('<h1>/</h1>');
    await expect(readFile(join(root, 'pre-file', 'client', 'about', 'index.html'), 'utf8')).rejects.toThrow();
  });

  it('refuses two pages that would write the same file instead of overwriting one', async () => {
    const plugin = resolved({ outDir: 'pre-clash' }, 'build');
    const config = call(plugin, 'config', {}, { command: 'build', mode: 'production' }) as UserConfig;
    await mkdir(join(root, 'pre-clash', 'server'), { recursive: true });
    await writeFile(
      join(root, 'pre-clash', 'server', 'server.mjs'),
      `(globalThis[Symbol.for('tupik.pages.htmlFiles')] = { value: 'file' });
(globalThis[Symbol.for('tupik.pages.prerender')] ??= []).push(async () => ['/', '/index']);
export default { fetch: (request) => new Response('<h1>x</h1>', { headers: { 'content-type': 'text/html' } }) };`,
    );
    const environments = { client: { name: 'client' }, ssr: { name: 'ssr', config: { logger: { info: vi.fn() } } } };

    await expect(config.builder?.buildApp?.({ environments, build: vi.fn() } as never)).rejects.toThrow(/\/ and \/index both write index\.html/);
  });

  it('writes those files even when there is no page to prerender', async () => {
    const plugin = resolved({ outDir: 'pre-only-sitemap' }, 'build');
    const config = call(plugin, 'config', {}, { command: 'build', mode: 'production' }) as UserConfig;
    await mkdir(join(root, 'pre-only-sitemap', 'server'), { recursive: true });
    await writeFile(
      join(root, 'pre-only-sitemap', 'server', 'server.mjs'),
      `(globalThis[Symbol.for('tupik.pages.buildFiles')] ??= []).push(() => [
  { path: '/sitemap.xml', file: 'sitemap.xml', body: '<urlset></urlset>', contentType: 'application/xml' },
]);
export default {};`,
    );
    const info = vi.fn();
    const environments = { client: { name: 'client' }, ssr: { name: 'ssr', config: { logger: { info } } } };
    await config.builder?.buildApp?.({ environments, build: vi.fn() } as never);

    expect(await readFile(join(root, 'pre-only-sitemap', 'client', 'sitemap.xml'), 'utf8')).toBe('<urlset></urlset>');
    expect(info).toHaveBeenCalledWith('tupik-pages: prerendered 1 page');
  });

  it('skips the write when nothing asked for it and refuses an entry without fetch', async () => {
    const plugin = resolved({ outDir: 'none' }, 'build');
    const config = call(plugin, 'config', {}, { command: 'build', mode: 'production' }) as UserConfig;
    await mkdir(join(root, 'none', 'server'), { recursive: true });
    await writeFile(join(root, 'none', 'server', 'server.mjs'), 'export default {};');
    const environments = { client: { name: 'client' }, ssr: { name: 'ssr', config: { logger: { info: vi.fn() } } } };
    await expect(config.builder?.buildApp?.({ environments, build: vi.fn() } as never)).resolves.toBeUndefined();
    await writeFile(
      join(root, 'none', 'server', 'server.mjs'),
      `(globalThis[Symbol.for('tupik.pages.prerender')] ??= []).push(async () => ['/']);\nexport default {};`,
    );
    await expect(config.builder?.buildApp?.({ environments, build: vi.fn() } as never)).rejects.toThrow(/default-export \{ fetch \}/);
  });
});

describe('virtual:tupik-pages/assets', () => {
  it('resolves only its own id', () => {
    const [plugin] = tupikPages();
    expect(call(plugin!, 'resolveId', VIRTUAL_ID)).toBe(RESOLVED_ID);
    expect(call(plugin!, 'resolveId', 'other')).toBeUndefined();
  });

  it('ignores other modules', async () => {
    expect(await call(resolved({}, 'serve'), 'load', 'other')).toBeUndefined();
  });

  it('points at the Vite client and the client entry in dev, under the base', async () => {
    const code = await call(resolved({ client: './src/client.ts' }, 'serve', '/app'), 'load', RESOLVED_ID);
    expect(code).toBe('export default {"always":["/app/@vite/client"],"scripts":["/app/src/client.ts"]};');
  });

  it('reads the built entry chunk and its styles from the client manifest', async () => {
    await writeManifest('dist-a', {
      'src/client.ts': { file: 'assets/client-abc.js', css: ['assets/client-abc.css'], isEntry: true, src: 'src/client.ts' },
    });
    const code = await call(resolved({ outDir: 'dist-a' }, 'build'), 'load', RESOLVED_ID);
    expect(code).toBe('export default {"scripts":["/assets/client-abc.js"],"styles":["/assets/client-abc.css"]};');
  });

  it('falls back to the entry chunk when no key matches, without styles', async () => {
    await writeManifest('dist-b', {
      'other.ts': { file: 'assets/other.js', src: 'other.ts' },
      'virtual:entry': { file: 'assets/entry.js', isEntry: true, css: [] },
    });
    const code = await call(resolved({ outDir: 'dist-b' }, 'build'), 'load', RESOLVED_ID);
    expect(code).toBe('export default {"scripts":["/assets/entry.js"]};');
  });

  it('finds the chunk by src when no chunk is marked as entry', async () => {
    await writeManifest('dist-c', { '_x': { file: 'assets/by-src.js', src: 'src/client.ts' } });
    const code = await call(resolved({ outDir: 'dist-c' }, 'build'), 'load', RESOLVED_ID);
    expect(code).toBe('export default {"scripts":["/assets/by-src.js"]};');
  });

  it('fails clearly without a manifest or without the client chunk', async () => {
    await expect(call(resolved({ outDir: 'missing' }, 'build'), 'load', RESOLVED_ID)).rejects.toThrow(/could not read the client manifest/);
    await writeManifest('dist-d', { 'other.ts': { file: 'assets/other.js', src: 'other.ts' } });
    await expect(call(resolved({ outDir: 'dist-d' }, 'build'), 'load', RESOLVED_ID)).rejects.toThrow(/no chunk for src\/client.ts/);
  });
});

describe('hotUpdate', () => {
  const run = (environment: string, clientModules: number | undefined) => {
    const [plugin] = tupikPages();
    const send = vi.fn();
    const server = {
      environments: {
        client: {
          moduleGraph: { getModulesByFile: () => (clientModules === undefined ? undefined : new Set(Array(clientModules).fill(0))) },
          hot: { send },
        },
      },
    };
    const hook = plugin!.hotUpdate as (this: unknown, options: unknown) => void;
    hook.call({ environment: { name: environment } }, { file: '/x.ts', server });
    return send;
  };

  it('reloads the page for a server-only file', () => {
    expect(run('ssr', undefined)).toHaveBeenCalledWith({ type: 'full-reload' });
    expect(run('ssr', 0)).toHaveBeenCalledTimes(1);
  });

  it('leaves client files and other environments to the normal HMR', () => {
    expect(run('ssr', 1)).not.toHaveBeenCalled();
    expect(run('client', undefined)).not.toHaveBeenCalled();
  });
});

describe('dev middleware', () => {
  let server: ViteDevServer | undefined;

  afterEach(async () => {
    await server?.close();
    server = undefined;
  });

  /** Starts Vite on a free port with the given server entry source and returns its origin. */
  async function dev(dir: string, source: string, options: Parameters<typeof tupikPages>[0] = {}): Promise<string> {
    const project = join(root, dir);
    await mkdir(join(project, 'src'), { recursive: true });
    await writeFile(join(project, 'src', 'server.ts'), source);
    await writeFile(join(project, 'src', 'client.ts'), 'export {};');
    server = await createServer({
      root: project,
      configFile: false,
      logLevel: 'silent',
      plugins: tupikPages(options),
      server: { port: 0, host: '127.0.0.1', hmr: false, ws: false },
    });
    await server.listen();
    return server.resolvedUrls!.local[0]!.replace(/\/$/, '');
  }

  it('answers every page through the server entry, with the dev assets', async () => {
    const origin = await dev(
      'ok',
      `import assets from 'virtual:tupik-pages/assets';
       export default { fetch: (req) => new Response(new URL(req.url).pathname + ' ' + JSON.stringify(assets), { headers: { 'x-page': '1' } }) };`,
    );
    const response = await fetch(origin + '/users/7');
    expect(response.status).toBe(200);
    expect(response.headers.get('x-page')).toBe('1');
    expect(await response.text()).toBe('/users/7 {"always":["/@vite/client"],"scripts":["/src/client.ts"]}');
  });

  it('imports a server entry outside the root by its absolute path', async () => {
    const outside = join(root, 'outside-server.ts');
    await writeFile(outside, `export default { fetch: () => new Response('outside') };`);
    const origin = await dev('outside', 'export default {};', { server: outside });
    expect(await (await fetch(origin + '/')).text()).toBe('outside');
  });

  it('answers 500 with the reason when the entry has no fetch', async () => {
    const origin = await dev('bad', 'export default {};');
    const response = await fetch(origin + '/');
    expect(response.status).toBe(500);
    expect(await response.text()).toMatch(/must default-export \{ fetch \}/);
  });

  it('answers 500 when the handler throws, and drops a response already started', async () => {
    const origin = await dev(
      'throws',
      `export default { fetch: (req) => {
         if (new URL(req.url).pathname === '/late') {
           return new Response(new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode('a')); }, pull() { throw new Error('late'); } }));
         }
         throw 'plain failure';
       } };`,
    );
    const early = await fetch(origin + '/');
    expect(early.status).toBe(500);
    expect(await early.text()).toBe('plain failure');
    // The body failed after the response began: the connection is dropped instead of a 500.
    await expect(fetch(origin + '/late').then((response) => response.text())).rejects.toThrow();
  });
});
