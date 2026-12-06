import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { createApp } from '../app.js';
import { isJsonContentType } from '../body.js';
import { serializeCookie } from '../cookies.js';
import { classify, schemaDataClasses } from '../data-classes.js';
import { finalize, pathnameOf } from '../http.js';
import { createModule } from '../module.js';

afterEach(() => {
  vi.restoreAllMocks();
});

const tick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 20));

describe('onSend that throws', () => {
  it('answers 500 instead of rejecting app.fetch', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const app = createApp().register(createModule().access('public').get('/ok', { handler: () => ({ ok: true }) }));
    app.onSend(() => {
      throw new Error('send hook broke');
    });

    const response = await app.fetch(new Request('http://localhost/ok'));

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ code: 'INTERNAL_ERROR', message: 'Internal Server Error' });
  });

  it('gives the error to onError before answering', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const seen: unknown[] = [];
    const app = createApp().register(createModule().access('public').get('/ok', { handler: () => ({ ok: true }) }));
    app.onSend((_ctx, response) => {
      if (response.status === 200) throw new Error('send hook broke');
    });
    app.onError((error) => {
      seen.push(error);
      return new Response('handled', { status: 502 });
    });

    const response = await app.fetch(new Request('http://localhost/ok'));

    expect(response.status).toBe(502);
    expect(await response.text()).toBe('handled');
    expect(seen).toHaveLength(1);
    expect((seen[0] as Error).message).toBe('send hook broke');
  });
});

describe('onRequest answering early releases the body clone', () => {
  it('cancels the source stream once the early response is sent', async () => {
    let cancelled = false;
    const source = new ReadableStream<Uint8Array>({
      pull(controller) {
        controller.enqueue(new TextEncoder().encode('"' + 'x'.repeat(16) + '"'));
      },
      cancel() {
        cancelled = true;
      },
    });
    const app = createApp().register(createModule().access('public').post('/echo', { handler: () => ({ ok: true }) }));
    app.onRequest(async (ctx) => {
      // Cancels the original branch; the engine's clone is the only other one.
      // Not awaited: a tee branch's cancel settles only once the other branch is cancelled too.
      ctx.req.body?.cancel().catch(() => undefined);
      return new Response('early', { status: 202 });
    });

    const response = await app.fetch(
      new Request('http://localhost/echo', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: source,
        duplex: 'half',
      } as RequestInit),
    );

    expect(response.status).toBe(202);
    await tick();
    expect(cancelled).toBe(true);
  });
});

describe('HEAD cancels the body it drops', () => {
  it('cancels a streamed body answered to a HEAD request', async () => {
    let cancelled = false;
    const readable = new ReadableStream<Uint8Array>({
      pull(controller) {
        controller.enqueue(new TextEncoder().encode('data'));
      },
      cancel() {
        cancelled = true;
      },
    });
    const app = createApp().register(createModule().access('public').get('/stream', { handler: (ctx) => ctx.stream(readable) }));

    const response = await app.fetch(new Request('http://localhost/stream', { method: 'HEAD' }));

    expect(response.status).toBe(200);
    expect(response.body).toBeNull();
    await tick();
    expect(cancelled).toBe(true);
  });

  it('finalize cancels the original body of a HEAD response', async () => {
    let cancelled = false;
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        controller.enqueue(new Uint8Array([1]));
      },
      cancel() {
        cancelled = true;
      },
    });
    finalize('HEAD', new Response(body));
    await tick();
    expect(cancelled).toBe(true);
  });
});

describe('data classes beyond the old 32-level walk limit', () => {
  function nestedSchema(levels: number): { schema: z.ZodType; leaf: z.ZodType } {
    const leaf = classify(z.object({ secret: z.string() }), { secret: 'secret' });
    let schema: z.ZodType = leaf;
    for (let index = 0; index < levels; index += 1) schema = z.object({ next: schema });
    return { schema, leaf };
  }

  it('still strips a secret field sitting 40 objects deep from the response', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { schema } = nestedSchema(40);
    let value: Record<string, unknown> = { secret: 'hunter2' };
    for (let index = 0; index < 40; index += 1) value = { next: value };

    const app = createApp().register(
      createModule().access('public').get('/deep', { schema: { response: { 200: schema } }, handler: () => value }),
    );
    const response = await app.fetch(new Request('http://localhost/deep'));

    expect(await response.text()).not.toContain('hunter2');
  });

  it('refuses to register a response schema nested beyond the walk limit', () => {
    const { schema } = nestedSchema(300);

    expect(() =>
      createApp().register(createModule().access('public').get('/too-deep', { schema: { response: { 200: schema } }, handler: () => ({}) })),
    ).toThrow(/nested deeper than/);
  });

  it('does not silently return an empty class list for a too-deep schema', () => {
    const { schema } = nestedSchema(300);

    expect(() => schemaDataClasses(schema)).toThrow(/nested deeper than/);
  });
});

describe('pathnameOf with a query that contains a slash', () => {
  it('does not take a slash inside the query for the path', () => {
    expect(pathnameOf('http://localhost?next=/admin')).toBe('/');
    expect(pathnameOf('http://localhost?a=/b#/c')).toBe('/');
  });

  it('keeps the path when the query also has slashes', () => {
    expect(pathnameOf('http://localhost/users?next=/admin')).toBe('/users');
  });
});

describe('isJsonContentType', () => {
  it('matches the media type, not a parameter that mentions JSON', () => {
    expect(isJsonContentType('text/plain; note=application/json')).toBe(false);
    expect(isJsonContentType('text/plain; charset=utf-8; x=+json')).toBe(false);
  });

  it('still accepts application/json and +json types, with parameters', () => {
    expect(isJsonContentType('application/json; charset=utf-8')).toBe(true);
    expect(isJsonContentType('application/problem+json')).toBe(true);
    expect(isJsonContentType('Application/JSON')).toBe(true);
  });
});

describe('set-cookie from the context', () => {
  it('appends a cookie once even when the context repeats it', async () => {
    const { withContextHeaders } = await import('../internal.js');
    const resHeaders = new Headers();
    resHeaders.append('set-cookie', 'sid=1; Path=/');
    resHeaders.append('set-cookie', 'sid=1; Path=/');

    const response = withContextHeaders(new Response('x'), { resHeaders });

    expect(response.headers.getSetCookie()).toEqual(['sid=1; Path=/']);
  });
});

describe('serializeCookie partitioned', () => {
  it('refuses Partitioned without Secure, like SameSite=None', () => {
    expect(() => serializeCookie('sid', 'abc', { partitioned: true, secure: false })).toThrow(/Partitioned requires Secure/);
    expect(serializeCookie('sid', 'abc', { partitioned: true, path: '/', sameSite: 'None' })).toContain('; Secure; ');
  });

  it('refuses Partitioned without SameSite=None or Path=/ (CHIPS)', () => {
    expect(() => serializeCookie('sid', 'abc', { partitioned: true, path: '/' })).toThrow(/Partitioned requires SameSite=None/);
    expect(() => serializeCookie('sid', 'abc', { partitioned: true, sameSite: 'None' })).toThrow(/Partitioned requires Path=\//);
    expect(serializeCookie('sid', 'abc', { partitioned: true, path: '/', sameSite: 'None' })).toBe(
      'sid=abc; Path=/; Secure; HttpOnly; SameSite=None; Partitioned',
    );
  });
});
