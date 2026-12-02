import { once } from 'node:events';
import { get as httpGet } from 'node:http';
import type { IncomingMessage, Server } from 'node:http';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp, createModule } from '@tupik/core';
import { requestUrl } from '../fast-path.js';
import { serve } from '../server.js';

async function listen(server: Server): Promise<string> {
  if (!server.listening) await once(server, 'listening');
  const address = server.address();
  if (address === null || typeof address === 'string') throw new Error('no address');
  return 'http://127.0.0.1:' + address.port;
}

async function close(server: Server): Promise<void> {
  server.closeAllConnections();
  await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
}

afterEach(() => {
  vi.restoreAllMocks();
});

/** GET with `node:http` (no undici in the way, so no client-side AbortController). */
async function get(url: string): Promise<string> {
  const [response] = (await once(httpGet(url), 'response')) as [IncomingMessage];
  let body = '';
  response.setEncoding('utf8');
  for await (const chunk of response) body += String(chunk);
  return body;
}

/** Counts `new AbortController()` calls while `run` executes. */
async function countControllers(run: () => Promise<void>): Promise<number> {
  const Original = globalThis.AbortController;
  let created = 0;
  globalThis.AbortController = class extends Original {
    constructor() {
      super();
      created += 1;
    }
  };
  try {
    await run();
  } finally {
    globalThis.AbortController = Original;
  }
  return created;
}

describe('lazy abort signal (Fase 7)', () => {
  it('creates an AbortController only when the handler reads the signal', async () => {
    const app = createApp().register(
      createModule()
        .access('public')
        .get('/plain', { handler: (ctx) => ctx.json({ ok: true }) })
        .get('/signal', { handler: (ctx) => ctx.json({ aborted: ctx.req.signal.aborted }) }),
    );
    const server = serve(app, { port: 0 });
    try {
      const base = await listen(server);
      const plain = await countControllers(async () => {
        expect(await get(base + '/plain')).toBe('{"ok":true}');
      });
      expect(plain).toBe(0);
      const reading = await countControllers(async () => {
        expect(await get(base + '/signal')).toBe('{"aborted":false}');
      });
      expect(reading).toBe(1);
    } finally {
      await close(server);
    }
  });
});

describe('synchronous app.handle (Fase 7)', () => {
  it('uses app.handle when the app exposes it, without going through fetch', async () => {
    const app = {
      [Symbol.for('tupik.acceptsRequestLike')]: true,
      handle: (request: { url: string }) => new Response('handled ' + new URL(request.url).pathname),
      fetch: () => Promise.reject(new Error('fetch must not be called')),
    };
    const server = serve(app, { port: 0 });
    try {
      const base = await listen(server);
      const response = await fetch(base + '/x');
      expect(response.status).toBe(200);
      expect(await response.text()).toBe('handled /x');
    } finally {
      await close(server);
    }
  });

  it('answers 500 when app.handle throws synchronously', async () => {
    const onError = vi.fn();
    const app = {
      [Symbol.for('tupik.acceptsRequestLike')]: true,
      handle: (): Response => {
        throw new Error('sync boom');
      },
      fetch: () => Promise.reject(new Error('unused')),
    };
    const server = serve(app, { port: 0, onError });
    try {
      const base = await listen(server);
      const response = await fetch(base + '/');
      expect(response.status).toBe(500);
      expect(onError).toHaveBeenCalledOnce();
    } finally {
      await close(server);
    }
  });
});

describe('requestUrl host cache (Fase 7)', () => {
  it('serializes alternating plain hosts like the URL parser', () => {
    for (let round = 0; round < 3; round += 1) {
      for (const host of ['localhost:3000', '127.0.0.1:3000', 'api.example.com', 'a.b-c.dev:8080']) {
        for (const target of ['/', '/users/42?x=1', '/a/./b', '/%7Euser', '/a b']) {
          expect(requestUrl(host, target)).toBe(new URL('http://' + host + target).href);
        }
      }
    }
  });

  it('still rejects unsafe hosts after many safe ones', () => {
    for (let index = 0; index < 200; index += 1) requestUrl('h' + index + '.example', '/');
    expect(() => requestUrl('a/admin?', '/')).toThrow(TypeError);
    expect(() => requestUrl('user@a', '/')).toThrow(TypeError);
  });
});
