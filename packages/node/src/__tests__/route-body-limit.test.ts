import { once } from 'node:events';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp, createModule } from '@tupik/core';
import { serve } from '../index.js';

const MIB = 1024 * 1024;
const servers: Server[] = [];

async function start(options: { bodyLimit?: number } = {}): Promise<string> {
  const handler = (ctx: { body: unknown }) => ({ size: String(ctx.body).length });
  const app = createApp().register(
    createModule().access('public').post('/default', { handler }).post('/import', { bodyLimit: 2 * MIB, handler }).post('/login', { bodyLimit: 16, handler }),
  );
  const server = serve(app, options);
  servers.push(server);
  if (!server.listening) await once(server, 'listening');
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

/** Status for a JSON body of exactly `bytes` bytes, with a `content-length` or chunked. */
async function post(url: string, bytes: number, chunked: boolean): Promise<number> {
  const text = '"' + 'x'.repeat(bytes - 2) + '"';
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: chunked ? new Blob([text]).stream() : text,
    ...(chunked && { duplex: 'half' }),
  } as RequestInit);
  await response.arrayBuffer();
  return response.status;
}

describe.each([false, true])('route bodyLimit behind serve (chunked: %s)', (chunked) => {
  afterEach(async () => {
    for (const server of servers.splice(0)) {
      server.closeAllConnections();
      await new Promise((done) => server.close(done));
    }
  });

  it('lets one route go above 1 MiB once serve allows it, and only that route', async () => {
    const base = await start({ bodyLimit: 2 * MIB });
    expect(await post(base + '/import', 2 * MIB, chunked)).toBe(200);
    expect(await post(base + '/default', MIB, chunked)).toBe(200);
    expect(await post(base + '/default', MIB + 1, chunked)).toBe(413);
    expect(await post(base + '/login', 16, chunked)).toBe(200);
    expect(await post(base + '/login', 17, chunked)).toBe(413);
  });

  it('keeps the limit of serve above the one of the route', async () => {
    const base = await start();
    expect(await post(base + '/import', MIB, chunked)).toBe(200);
    expect(await post(base + '/import', MIB + 1, chunked)).toBe(413);
  });
});
