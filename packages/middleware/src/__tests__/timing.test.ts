import { createApp, createModule } from '@tupik/core';
import { describe, expect, it } from 'vitest';
import { timing } from '../timing.js';
import { harness, request } from './helpers.js';

const APP_DURATION = /^app;dur=\d+\.\d$/;

describe('timing', () => {
  it('adds app duration and preserves status/body', async () => {
    const { app, calls } = harness(timing());
    const response = await app.fetch(request('/'));

    expect(calls()).toBe(1);
    expect(response.status).toBe(200);
    expect(response.headers.get('server-timing')).toMatch(APP_DURATION);
    await expect(response.json()).resolves.toEqual({ ok: true });
  });

  it('appends to an existing Server-Timing value', async () => {
    const { app } = harness(timing(), (ctx) => {
      ctx.header('server-timing', 'db;dur=1');
      return { ok: true };
    });

    const value = (await app.fetch(request('/'))).headers.get('server-timing');
    expect(value).toMatch(new RegExp('^db;dur=1, app;dur=\\d+\\.\\d$'));
  });

  it('uses a custom metric and description', async () => {
    const { app } = harness(timing({ metric: 'render', description: 'home page' }));
    const value = (await app.fetch(request('/'))).headers.get('server-timing');
    expect(value).toMatch(/^render;dur=\d+\.\d;desc="home page"$/);
  });

  it('escapes quotes and backslashes in the description', async () => {
    const { app } = harness(timing({ description: 'a "quoted" \\ path' }));
    const value = (await app.fetch(request('/'))).headers.get('server-timing') ?? '';
    expect(value).toContain('desc="a \\"quoted\\" \\\\ path"');
  });

  it('writes a custom header name', async () => {
    const { app } = harness(timing({ header: 'x-server-timing' }));
    const response = await app.fetch(request('/'));
    expect(response.headers.get('x-server-timing')).toMatch(APP_DURATION);
    expect(response.headers.has('server-timing')).toBe(false);
  });

  it('works with a raw Response and preserves its status, body and headers', async () => {
    const { app } = harness(
      timing(),
      () => new Response('created', { status: 201, headers: { 'x-raw': '1' } }),
    );
    const response = await app.fetch(request('/'));

    expect(response.status).toBe(201);
    expect(response.headers.get('x-raw')).toBe('1');
    expect(response.headers.get('server-timing')).toMatch(APP_DURATION);
    await expect(response.text()).resolves.toBe('created');
  });

  it('copies a Response with immutable headers and leaves the original untouched', async () => {
    const redirect = Response.redirect('https://example.com');
    const { app } = harness(timing(), () => redirect);
    const response = await app.fetch(request('/'));

    expect(response).not.toBe(redirect);
    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toBe('https://example.com/');
    expect(response.headers.get('server-timing')).toMatch(APP_DURATION);
    expect(redirect.headers.has('server-timing')).toBe(false);
  });

  it('appends to an existing Server-Timing on a raw Response', async () => {
    const { app } = harness(
      timing(),
      () => new Response('ok', { headers: { 'server-timing': 'db;dur=1' } }),
    );
    const value = (await app.fetch(request('/'))).headers.get('server-timing');
    expect(value).toMatch(/^db;dur=1, app;dur=\d+\.\d$/);
  });

  it('works with a 204/undefined result', async () => {
    const { app } = harness(timing(), () => undefined);
    const response = await app.fetch(request('/'));

    expect(response.status).toBe(204);
    expect(response.headers.get('server-timing')).toMatch(APP_DURATION);
    await expect(response.text()).resolves.toBe('');
  });

  it('keeps the entry when a downstream middleware returns undefined', async () => {
    const app = createApp();
    app.register(
      createModule('', { access: 'public' })
        .use(timing())
        .use(async () => undefined)
        .get('/', { handler: () => ({ ok: true }) }),
    );

    const response = await app.fetch(request('/'));
    expect(response.status).toBe(204);
    expect(response.headers.get('server-timing')).toMatch(/^app;dur=\d+(\.\d)?$/);
    await expect(response.text()).resolves.toBe('');
  });

  it('does not attach a header when the handler throws', async () => {
    const app = createApp();
    app.register(
      createModule('', { access: 'public' })
        .use(timing())
        .get('/', {
          handler: () => {
            throw new Error('boom');
          },
        }),
    );

    const response = await app.fetch(request('/'));
    expect(response.status).toBe(500);
    expect(response.headers.has('server-timing')).toBe(false);
  });

  it('returns a status-0 network error untouched', async () => {
    const { app } = harness(timing(), () => Response.error());
    const response = await app.fetch(request('/'));

    expect(response.status).toBe(0);
    expect(response.headers.has('server-timing')).toBe(false);
  });

  it('validates metric and header at construction', () => {
    expect(() => timing({ metric: '' })).toThrow(TypeError);
    expect(() => timing({ metric: 'bad metric' })).toThrow(TypeError);
    expect(() => timing({ header: '' })).toThrow(TypeError);
    expect(() => timing({ header: 'bad header' })).toThrow(TypeError);
    // @ts-expect-error metric must be a string at runtime.
    expect(() => timing({ metric: 42 })).toThrow(TypeError);
    // @ts-expect-error header must be a string at runtime.
    expect(() => timing({ header: null })).toThrow(TypeError);
    // @ts-expect-error description must be a string at runtime.
    expect(() => timing({ description: 42 })).toThrow(TypeError);
    expect(() => timing({ metric: 'app' })).not.toThrow();
    expect(() => timing({ header: 'x-server-timing' })).not.toThrow();
  });

  it('rejects CR, LF and other control characters in the description', () => {
    expect(() => timing({ description: 'a\r\nb' })).toThrow(TypeError);
    expect(() => timing({ description: 'a\nb' })).toThrow(TypeError);
    expect(() => timing({ description: 'a\u0000b' })).toThrow(TypeError);
    expect(() => timing({ description: 'a\u007fb' })).toThrow(TypeError);
  });

  it('allows a tab in the description because a quoted-string permits HTAB', async () => {
    const { app } = harness(timing({ description: 'a\tb' }));
    const value = (await app.fetch(request('/'))).headers.get('server-timing') ?? '';
    expect(value).toContain('desc="a\tb"');
  });

  it('measures downstream middleware and handlers with one entry', async () => {
    let inner = '';
    const app = createApp();
    app.register(
      createModule('', { access: 'public' })
        .use(timing())
        .use(async (_ctx, next) => {
          const start = performance.now();
          const response = await next();
          inner = (performance.now() - start).toFixed(1);
          return response;
        })
        .get('/', { handler: () => ({ ok: true }) }),
    );

    const value = (await app.fetch(request('/'))).headers.get('server-timing') ?? '';
    expect(value).toMatch(APP_DURATION);
    const duration = Number(value.match(/dur=([\d.]+)/)?.[1] ?? '0');
    expect(duration).toBeGreaterThanOrEqual(Number(inner));
  });
});
