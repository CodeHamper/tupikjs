import { describe, expect, it } from 'vitest';
import { compose, createApp, createContext, createModule, createPipeline, LIGHT_RESPONSE, ACCEPTS_LIGHT_RESPONSE } from '../index.js';
import type { LightResponseData, MiddlewareHandler } from '../index.js';

type Deps = Record<string, unknown>;

/** A request that opts into light responses, like `@tupik/node`'s `NodeRequest`. */
function lightRequest(url = 'http://localhost/', method = 'GET'): Request {
  const req = new Request(url, { method });
  Object.defineProperty(req, ACCEPTS_LIGHT_RESPONSE, { value: true });
  return req;
}

function lightData(response: Response): LightResponseData | undefined {
  return (response as Response & { [LIGHT_RESPONSE]?: LightResponseData })[LIGHT_RESPONSE];
}

describe('lazy ctx.resHeaders', () => {
  it('materializes a Headers instance on first read and keeps it', () => {
    const ctx = createContext<Deps>({ req: new Request('http://localhost/'), deps: {} });
    const headers = ctx.resHeaders;
    expect(headers).toBeInstanceOf(Headers);
    expect(ctx.resHeaders).toBe(headers);
  });

  it('applies headers mutated directly on ctx.resHeaders to json()', () => {
    const ctx = createContext<Deps>({ req: new Request('http://localhost/'), deps: {} });
    ctx.resHeaders.set('x-direct', '1');
    const response = ctx.json({ ok: true });
    expect(response.headers.get('x-direct')).toBe('1');
    expect(response.headers.get('content-type')).toBe('application/json; charset=utf-8');
  });

  it('accepts assignment of a new Headers instance', () => {
    const ctx = createContext<Deps>({ req: new Request('http://localhost/'), deps: {} });
    ctx.resHeaders = new Headers({ 'x-assigned': 'yes' });
    expect(ctx.text('hi').headers.get('x-assigned')).toBe('yes');
  });

  it('exposes rawStore lazily as a stable Map', () => {
    const ctx = createContext<Deps>({ req: new Request('http://localhost/'), deps: {} });
    ctx.rawStore.set('a', 1);
    expect(ctx.rawStore).toBeInstanceOf(Map);
    expect(ctx.rawStore.get('a')).toBe(1);
    const replacement = new Map<string, unknown>([['b', 2]]);
    ctx.rawStore = replacement;
    expect(ctx.rawStore).toBe(replacement);
  });
});

describe('light responses', () => {
  it('are not produced for a plain Request', () => {
    const ctx = createContext<Deps>({ req: new Request('http://localhost/'), deps: {} });
    expect(lightData(ctx.json({ ok: true }))).toBeUndefined();
  });

  it('carry status, body and content type when the request opts in', async () => {
    const ctx = createContext<Deps>({ req: lightRequest(), deps: {} });
    const response = ctx.status(201).json({ ok: 'é' });
    expect(response).toBeInstanceOf(Response);
    expect(lightData(response)).toEqual({
      status: 201,
      body: '{"ok":"é"}',
      contentType: 'application/json; charset=utf-8',
    });
    expect(response.status).toBe(201);
    expect(response.ok).toBe(true);
    // Reading anything beyond status materializes a native Response.
    expect(response.headers.get('content-type')).toBe('application/json; charset=utf-8');
    expect(lightData(response)).toBeUndefined();
    expect(await response.text()).toBe('{"ok":"é"}');
    expect(response.bodyUsed).toBe(true);
  });

  it('mirror the native Response surface', async () => {
    const ctx = createContext<Deps>({ req: lightRequest(), deps: {} });
    const text = ctx.text('hello');
    expect(text.statusText).toBe('');
    expect(text.type).toBe('default');
    expect(text.url).toBe('');
    expect(text.redirected).toBe(false);
    expect(text.body).toBeInstanceOf(ReadableStream);
    const html = ctx.html('<p>x</p>');
    const copy = html.clone();
    expect(await copy.text()).toBe('<p>x</p>');
    expect(new TextDecoder().decode(await html.arrayBuffer())).toBe('<p>x</p>');
    expect(await ctx.json({ a: 1 }).json()).toEqual({ a: 1 });
    expect(await ctx.text('b').blob()).toBeInstanceOf(Blob);
    expect(Array.from(await ctx.text('c').bytes())).toEqual([99]);
    // Delegated to the native Response (a text/plain body is not form data).
    await expect(ctx.text('a=1').formData()).rejects.toThrow(TypeError);
    expect(ctx.status(404).text('x').ok).toBe(false);
  });

  it('fall back to a native Response once response headers are touched', () => {
    const ctx = createContext<Deps>({ req: lightRequest(), deps: {} });
    const response = ctx.header('x-a', '1').json({ ok: true });
    expect(lightData(response)).toBeUndefined();
    expect(response.headers.get('x-a')).toBe('1');
  });

  it('answer a null-body status with an empty native response, and keep the native validation of the others', () => {
    for (const req of [lightRequest(), new Request('http://localhost/')]) {
      const empty = createContext<Deps>({ req, deps: {} }).status(204).json({ ok: true });
      expect(lightData(empty)).toBeUndefined();
      expect(empty.body).toBeNull();
      expect(() => createContext<Deps>({ req, deps: {} }).status(700).json({ ok: true })).toThrow(RangeError);
      expect(() => createContext<Deps>({ req, deps: {} }).status(101).json({ ok: true })).toThrow(RangeError);
    }
  });

  it('survive onSend hooks and HEAD requests in the app engine', async () => {
    const app = createApp()
      .register(createModule().access('public').get('/', { handler: (ctx) => ctx.json({ ok: true }) }))
      .onSend((_ctx, response) => {
        response.headers.set('x-sent', '1');
      });
    const response = await app.fetch(lightRequest());
    expect(response.headers.get('x-sent')).toBe('1');
    expect(await response.json()).toEqual({ ok: true });

    const head = await createApp()
      .register(createModule().access('public').get('/', { handler: () => ({ ok: true }) }))
      .fetch(lightRequest('http://localhost/', 'HEAD'));
    expect(head.status).toBe(200);
    expect(head.body).toBeNull();
    expect(head.headers.get('content-type')).toBe('application/json; charset=utf-8');
  });

  it('are returned untouched by the engine when no hook needs them', async () => {
    const app = createApp().register(createModule().access('public').get('/', { handler: () => ({ ok: true }) }));
    const response = await app.fetch(lightRequest());
    expect(lightData(response)?.body).toBe('{"ok":true}');
  });
});

describe('engine fast path', () => {
  it('runs hooks registered after the first request', async () => {
    const app = createApp().register(createModule().access('public').get('/', { handler: () => 'x' }));
    expect(await (await app.fetch(new Request('http://localhost/'))).text()).toBe('x');
    const calls: string[] = [];
    app.onRequest(() => void calls.push('request'));
    app.preHandler(() => void calls.push('pre'));
    app.onSend(() => void calls.push('send'));
    await app.fetch(new Request('http://localhost/'));
    expect(calls).toEqual(['request', 'pre', 'send']);
  });

  it('turns a synchronous handler throw into the error path', async () => {
    const app = createApp().register(
      createModule().access('public').get('/', {
        handler: () => {
          throw new Error('boom');
        },
      }),
    );
    const response = await app.fetch(new Request('http://localhost/'));
    expect(response.status).toBe(500);
  });
});

describe('precompiled pipelines', () => {
  const ctxOf = () => createContext<Deps>({ req: new Request('http://localhost/'), deps: {} });

  it('reject (not throw) when a handler without middleware throws synchronously', async () => {
    const run = createPipeline<Deps>([], () => {
      throw new Error('sync');
    });
    const pending = run(ctxOf());
    expect(pending).toBeInstanceOf(Promise);
    await expect(pending).rejects.toThrow('sync');
  });

  it('serialize sync, async and void handler results', async () => {
    expect(await (await createPipeline<Deps>([], () => ({ a: 1 }))(ctxOf())).json()).toEqual({ a: 1 });
    expect(await (await createPipeline<Deps>([], async () => 'txt')(ctxOf())).text()).toBe('txt');
    expect((await createPipeline<Deps>([], () => undefined)(ctxOf())).status).toBe(204);
  });

  it('keep rejecting a double next() call', async () => {
    const twice: MiddlewareHandler<Deps> = async (_ctx, next) => {
      await next();
      return next();
    };
    await expect(compose<Deps>([twice])(ctxOf())).rejects.toThrow('next() called multiple times');
  });

  it('turn a synchronous middleware throw into a rejection', async () => {
    const bad = (() => {
      throw new Error('mw');
    }) as unknown as MiddlewareHandler<Deps>; // deliberately violates the async contract
    const pending = compose<Deps>([bad])(ctxOf());
    expect(pending).toBeInstanceOf(Promise);
    await expect(pending).rejects.toThrow('mw');
  });
});
