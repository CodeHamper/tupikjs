import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { UserConfig } from 'vite';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { renderStatic, renderStaticEach } from '../index.js';
import type { StaticFile } from '../index.js';
import { tupikPages } from '../vite.js';

/** A fetch whose responses are released by hand, counting how many are in flight. */
function gatedFetch() {
  const waiting: (() => void)[] = [];
  const started: string[] = [];
  let running = 0;
  let most = 0;
  const fetch = async (request: Request): Promise<Response> => {
    const path = new URL(request.url).pathname;
    started.push(path);
    most = Math.max(most, (running += 1));
    await new Promise<void>((resolve) => waiting.push(resolve));
    running -= 1;
    return new Response(`<h1>${path}</h1>`, { headers: { 'content-type': 'text/html' } });
  };
  /** Lets the microtasks and timers already queued run, then releases everything waiting, until nothing waits. */
  const drain = async (): Promise<void> => {
    for (let idle = 0; idle < 3; ) {
      await new Promise((resolve) => setTimeout(resolve, 0));
      if (waiting.length === 0) idle += 1;
      else idle = 0;
      for (const release of waiting.splice(0)) release();
    }
  };
  return { fetch, drain, started, most: () => most, waiting };
}

const PATHS = ['/a', '/b', '/c', '/d', '/e', '/f', '/g'];
const instant = (request: Request): Response => new Response(new URL(request.url).pathname, { headers: { 'content-type': 'text/html' } });

describe('renderStatic concurrency', () => {
  it('renders one path at a time by default', async () => {
    const gate = gatedFetch();
    const done = renderStatic(gate.fetch, PATHS);
    await gate.drain();

    expect((await done).map((file) => file.path)).toEqual(PATHS);
    expect(gate.most()).toBe(1);
    expect(gate.started).toEqual(PATHS);
  });

  it('never has more requests in flight than the limit, and uses the whole limit', async () => {
    const gate = gatedFetch();
    const done = renderStatic(gate.fetch, PATHS, undefined, undefined, { concurrency: 3 });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(gate.started).toEqual(['/a', '/b', '/c']);
    expect(gate.waiting).toHaveLength(3);
    await gate.drain();
    const files = await done;

    expect(gate.most()).toBe(3);
    expect(gate.started).toHaveLength(PATHS.length);
    expect(files.map((file) => file.path)).toEqual(PATHS);
    expect(files.map((file) => file.body)).toEqual(PATHS.map((path) => `<h1>${path}</h1>`));
  });

  it('keeps the order of the paths whatever order the responses arrive in', async () => {
    const delays: Record<string, number> = { '/a': 20, '/b': 0, '/c': 10 };
    const fetch = async (request: Request): Promise<Response> => {
      const path = new URL(request.url).pathname;
      await new Promise((resolve) => setTimeout(resolve, delays[path] ?? 0));
      return instant(request);
    };

    expect((await renderStatic(fetch, ['/a', '/b', '/c'], undefined, undefined, { concurrency: 3 })).map((file) => file.file)).toEqual([
      'a/index.html',
      'b/index.html',
      'c/index.html',
    ]);
  });

  it('refuses a limit that is not a positive whole number', async () => {
    for (const concurrency of [0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, '2' as unknown as number]) {
      await expect(renderStatic(instant, ['/a'], undefined, undefined, { concurrency })).rejects.toThrow('pages: prerender `concurrency` must be a positive whole number');
    }
  });

  it('starts no new request after one fails', async () => {
    const started: string[] = [];
    const fetch = async (request: Request): Promise<Response> => {
      const path = new URL(request.url).pathname;
      started.push(path);
      await new Promise((resolve) => setTimeout(resolve, 0));
      return path === '/b' ? new Response('no', { status: 500 }) : instant(request);
    };

    await expect(renderStatic(fetch, PATHS, undefined, undefined, { concurrency: 2 })).rejects.toThrow(/prerender of \/b answered 500/);
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(started.length).toBeLessThan(PATHS.length);
  });
});

describe('renderStaticEach', () => {
  it('hands each file to write as it is rendered and keeps only its path and file', async () => {
    const written: StaticFile[] = [];
    const pages = await renderStaticEach(instant, ['/', '/about', '/llms.txt'], { write: (file) => void written.push(file) });

    expect(pages).toEqual([
      { path: '/', file: 'index.html' },
      { path: '/about', file: 'about/index.html' },
      { path: '/llms.txt', file: 'llms.txt' },
    ]);
    expect(written.map((file) => file.file)).toEqual(['index.html', 'about/index.html', 'llms.txt']);
    expect(written[2]?.body).toBeInstanceOf(Uint8Array);
  });

  it('writes a file before the next path is requested, so the site never sits in memory', async () => {
    const events: string[] = [];
    const fetch = (request: Request): Response => (events.push(`fetch ${new URL(request.url).pathname}`), instant(request));
    await renderStaticEach(fetch, ['/a', '/b', '/c'], {
      write: async (file) => {
        await new Promise((resolve) => setTimeout(resolve, 0));
        events.push(`write ${file.path}`);
      },
    });

    expect(events).toEqual(['fetch /a', 'write /a', 'fetch /b', 'write /b', 'fetch /c', 'write /c']);
  });

  it('counts a slow write against the limit', async () => {
    let writing = 0;
    let most = 0;
    await renderStaticEach(instant, PATHS, {
      concurrency: 2,
      htmlFiles: 'file',
      write: async () => {
        most = Math.max(most, (writing += 1));
        await new Promise((resolve) => setTimeout(resolve, 0));
        writing -= 1;
      },
    });

    expect(most).toBe(2);
  });

  it('stops and rejects when a write fails', async () => {
    let fetched = 0;
    const fetch = (request: Request): Response => ((fetched += 1), instant(request));

    await expect(renderStaticEach(fetch, PATHS, { write: () => Promise.reject(new Error('disk full')) })).rejects.toThrow('disk full');
    expect(fetched).toBe(1);
  });
});

describe('prerender after the build, with a limit', () => {
  let root: string;
  beforeAll(async () => {
    root = await mkdtemp(join(tmpdir(), 'tupik-pages-limit-'));
  });
  afterAll(async () => {
    await rm(root, { recursive: true, force: true });
  });

  async function build(outDir: string, options: Parameters<typeof tupikPages>[0], entry: string): Promise<ReturnType<typeof vi.fn>> {
    const [plugin] = tupikPages({ ...options, outDir });
    const hook = (name: 'configResolved' | 'config') => plugin?.[name] as unknown as (...args: unknown[]) => unknown;
    hook('configResolved').call({}, { root, base: '/', command: 'build' });
    const config = hook('config').call({}, {}, { command: 'build', mode: 'production' }) as UserConfig;
    await mkdir(join(root, outDir, 'server'), { recursive: true });
    await writeFile(join(root, outDir, 'server', 'server.mjs'), entry);
    const info = vi.fn();
    const environments = { client: { name: 'client' }, ssr: { name: 'ssr', config: { logger: { info } } } };
    await config.builder?.buildApp?.({ environments, build: vi.fn() } as never);
    return info;
  }

  const ENTRY = `const paths = ['/', '/a', '/b', '/c', '/d', '/e'];
(globalThis[Symbol.for('tupik.pages.prerender')] ??= []).push(async () => paths);
const state = (globalThis.__tupikLimit = { running: 0, most: 0, count: 0 });
export default { fetch: async (request) => {
  state.count += 1;
  state.most = Math.max(state.most, (state.running += 1));
  await new Promise((resolve) => setTimeout(resolve, 5));
  state.running -= 1;
  return new Response('<h1>' + new URL(request.url).pathname + '</h1>', { headers: { 'content-type': 'text/html' } });
} };`;
  const state = (): { most: number; count: number } => (globalThis as unknown as { __tupikLimit: { most: number; count: number } }).__tupikLimit;

  it('renders one page at a time by default and writes every file', async () => {
    const info = await build('one', {}, ENTRY);

    expect(state()).toMatchObject({ most: 1, count: 6 });
    expect(await readFile(join(root, 'one', 'client', 'e', 'index.html'), 'utf8')).toBe('<h1>/e</h1>');
    expect(info).toHaveBeenCalledWith('tupik-pages: prerendered 6 pages');
  });

  it('renders up to prerenderConcurrency pages at once', async () => {
    const info = await build('four', { prerenderConcurrency: 4 }, ENTRY);

    expect(state()).toMatchObject({ most: 4, count: 6 });
    expect(await readFile(join(root, 'four', 'client', 'index.html'), 'utf8')).toBe('<h1>/</h1>');
    expect(await readFile(join(root, 'four', 'client', 'c', 'index.html'), 'utf8')).toBe('<h1>/c</h1>');
    expect(info).toHaveBeenCalledWith('tupik-pages: prerendered 6 pages');
  });

  it('refuses an invalid prerenderConcurrency when the plugin is created', () => {
    expect(() => tupikPages({ prerenderConcurrency: 0 })).toThrow('tupik-pages: `prerenderConcurrency` must be a positive whole number');
  });

  it('refuses two pages with the same output file before rendering any', async () => {
    const entry = `(globalThis[Symbol.for('tupik.pages.htmlFiles')] = { value: 'file' });
(globalThis[Symbol.for('tupik.pages.prerender')] ??= []).push(async () => ['/', '/index']);
globalThis.__tupikClash = 0;
export default { fetch: () => ((globalThis.__tupikClash += 1), new Response('<h1>x</h1>', { headers: { 'content-type': 'text/html' } })) };`;

    await expect(build('clash', {}, entry)).rejects.toThrow(/\/ and \/index both write index\.html/);
    expect((globalThis as unknown as { __tupikClash: number }).__tupikClash).toBe(0);
  });
});
