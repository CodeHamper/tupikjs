import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import { build } from 'unbuild';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import * as source from '../index.js';

/**
 * A `Request` follows its signal through a weak reference: a collection in the middle of a call must not cost it the
 * timeout or the abort. Real sockets and the real `fetch`; without the fix these calls never settle.
 */
setFlagsFromString('--expose-gc');
const gc = runInNewContext('gc') as () => void;

const root = fileURLToPath(new URL('../../', import.meta.url));
let outDir: string;
let minified: typeof source;

// The package as an app ships it: a bundler must not drop the reference that keeps the request alive.
beforeAll(async () => {
  outDir = await mkdtemp(join(root, 'node_modules', '.signal-gc-'));
  await build(root, false, { outDir, declaration: false, clean: false, rollup: { esbuild: { minify: true } } });
  minified = (await import(pathToFileURL(join(outDir, 'index.mjs')).href)) as typeof source;
}, 60_000);

afterAll(() => rm(outDir, { recursive: true, force: true }));

let server: Server;
let baseUrl: string;
let arrived: Promise<unknown>;

beforeEach(async () => {
  // No answer ever ends: `/hang` sends nothing, the others send the headers and the first bytes.
  server = createServer((req, res) => {
    if (req.url === '/hang') return;
    res.writeHead(200, { 'content-type': req.url === '/events' ? 'text/event-stream' : 'text/plain' });
    res.write('data: first\n\n');
  });
  arrived = once(server, 'request');
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  baseUrl = 'http://127.0.0.1:' + (server.address() as AddressInfo).port;
});

afterEach(() => {
  server.closeAllConnections();
  server.close();
});

/** Collects a few times, with turns in between for the finalizers and for what the call does meanwhile. */
async function collect(): Promise<void> {
  for (let round = 0; round < 5; round += 1) {
    gc();
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
}

describe.each([
  ['the source', () => source],
  ['the minified build', () => minified],
])('a garbage collection during a call of %s', (_name, load) => {
  it.each(['/hang', '/body'])('keeps the timeout of GET %s', async (path) => {
    const pending = load().createClient({ baseUrl, timeout: 250 }).get(path);
    await Promise.race([arrived, pending]);
    await collect();
    const result = await pending;
    expect(!result.ok && result.kind).toBe('timeout');
  });

  it.each(['/hang', '/body'])('keeps the abort of the caller on GET %s', async (path) => {
    const controller = new AbortController();
    const pending = load().createClient({ baseUrl }).get(path, { signal: controller.signal });
    await arrived;
    await collect();
    controller.abort();
    const result = await pending;
    expect(!result.ok && result.kind).toBe('abort');
  });

  it('keeps the abort of an SSE stream that waits for the response', async () => {
    const controller = new AbortController();
    const next = load().connectSse(baseUrl + '/hang', { signal: controller.signal }).next();
    await arrived;
    await collect();
    controller.abort();
    expect((await next).done).toBe(true);
  });

  it('keeps the abort of an SSE stream that waits for the next event', async () => {
    const controller = new AbortController();
    const events = load().connectSse(baseUrl + '/events', { signal: controller.signal });
    expect((await events.next()).value).toMatchObject({ data: 'first' });
    const next = events.next();
    await collect();
    controller.abort();
    expect((await next).done).toBe(true);
  });
});
