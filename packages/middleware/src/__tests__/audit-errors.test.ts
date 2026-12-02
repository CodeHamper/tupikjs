import { createApp, createModule, HttpError } from '@tupik/core';
import { describe, expect, it } from 'vitest';
import { audit, clientIp, errorReporter, requestId, tenant } from '../index.js';
import type { AuditEvent } from '../index.js';
import { request } from './helpers.js';

describe('audit', () => {
  function setup(handler: () => unknown = () => ({ ok: true })) {
    const events: AuditEvent[] = [];
    const module = createModule('', { access: 'public' })
      .use(clientIp({ trust: 'cloudflare' }))
      .use(tenant({ from: 'header', verify: (_ctx, id) => id }))
      .use(audit({ sink: (event) => void events.push(event), principal: (ctx) => ctx.req.headers.get('x-user') ?? undefined, now: () => 1000 }))
      .post('/patients/:patientId/notes/:noteId', { handler: () => handler() as object });
    const app = createApp();
    app.register(module);
    return { app, events };
  }

  it('records who touched what, never the body, with a masked IP', async () => {
    const { app, events } = setup();
    await app.fetch(
      request('/patients/p1/notes/n9?secret=1', {
        method: 'POST',
        body: JSON.stringify({ diagnosis: 'private' }),
        headers: { 'content-type': 'application/json', 'x-user': 'u7', 'x-workspace-id': 'w1', 'cf-connecting-ip': '203.0.113.77' },
      }),
    );
    expect(events).toHaveLength(1);
    const [event] = events;
    expect(event).toMatchObject({
      at: 1000,
      method: 'POST',
      path: '/patients/p1/notes/n9',
      principal: 'u7',
      tenant: 'w1',
      ids: { patientId: 'p1', noteId: 'n9' },
      status: 200,
      ip: '203.0.113.0',
    });
    expect(typeof event?.durationMs).toBe('number');
    expect(JSON.stringify(events)).not.toContain('private');
  });

  it('records failures as 500 and rethrows', async () => {
    const { app, events } = setup(() => {
      throw new Error('boom');
    });
    const response = await app.fetch(request('/patients/p1/notes/n1', { method: 'POST', headers: { 'x-workspace-id': 'w1' } }));
    expect(response.status).toBe(500);
    expect(events[0]?.status).toBe(500);
  });

  it('uses waitUntil when the runtime has it and survives a failing sink', async () => {
    const pending: Promise<unknown>[] = [];
    const app = createApp();
    app.register(
      createModule('', { access: 'public' })
        .use(audit({ sink: () => Promise.reject(new Error('db down')) }))
        .get('/', { handler: () => ({}) }),
    );
    const response = await app.fetch(request('/'), {}, { waitUntil: (promise) => void pending.push(promise) });
    expect(response.status).toBe(200);
    expect(pending).toHaveLength(1);
    await Promise.allSettled(pending);
  });
});

describe('errorReporter', () => {
  const DSN = 'https://public123@errors.example.com/prefix/42';

  function setup(handler: () => unknown, waitUntil?: (promise: Promise<unknown>) => void) {
    const sent: Array<{ url: string; init: RequestInit }> = [];
    const app = createApp();
    app.register(
      createModule('', { access: 'public' })
        .use(requestId())
        .use(errorReporter({ dsn: DSN, environment: 'test', release: '1.0.0', fetch: async (url, init) => (sent.push({ url, init }), new Response('{}')) }))
        .get('/fail', { handler: () => handler() as object }),
    );
    const run = (headers: Record<string, string> = {}) =>
      app.fetch(request('/fail?email=a@b.c', { headers }), {}, waitUntil === undefined ? undefined : { waitUntil });
    return { sent, run };
  }

  it('sends a Sentry envelope without personal data and rethrows', async () => {
    const pending: Promise<unknown>[] = [];
    const { sent, run } = setup(() => {
      throw new TypeError('kaboom');
    }, (promise) => void pending.push(promise));
    const response = await run({ authorization: 'Bearer secret-token', cookie: 'sid=1', 'x-forwarded-for': '198.51.100.23', accept: 'json' });
    expect(response.status).toBe(500);
    await Promise.all(pending);
    expect(sent).toHaveLength(1);
    const call = sent[0];
    expect(call?.url).toBe('https://errors.example.com/prefix/api/42/envelope/');
    const headers = new Headers(call?.init.headers);
    expect(headers.get('x-sentry-auth')).toContain('sentry_key=public123');
    const [header, item, eventLine] = String(call?.init.body).split('\n');
    expect(JSON.parse(header ?? '{}')).toMatchObject({ dsn: DSN });
    expect(JSON.parse(item ?? '{}')).toMatchObject({ type: 'event' });
    const event = JSON.parse(eventLine ?? '{}');
    expect(event).toMatchObject({
      level: 'error',
      environment: 'test',
      release: '1.0.0',
      exception: { values: [{ type: 'TypeError', value: 'kaboom' }] },
      request: { method: 'GET', url: 'http://localhost/fail' },
    });
    expect(event.event_id).toMatch(/^[0-9a-f]{32}$/);
    expect(event.request.headers).toMatchObject({ authorization: '[redacted]', cookie: '[redacted]', 'x-forwarded-for': '198.51.100.0', accept: 'json' });
    expect(event.tags.request_id).toMatch(/.+/);
    expect(JSON.stringify(event)).not.toContain('secret-token');
    expect(JSON.stringify(event)).not.toContain('a@b.c');
  });

  it('skips expected 4xx HttpErrors and never blocks on a failing transport', async () => {
    const quiet = setup(() => {
      throw HttpError.notFound();
    });
    expect((await quiet.run()).status).toBe(404);
    expect(quiet.sent).toHaveLength(0);

    const app = createApp();
    app.register(
      createModule('', { access: 'public' })
        .use(errorReporter({ dsn: DSN, fetch: () => Promise.reject(new Error('offline')) }))
        .get('/', { handler: () => { throw new Error('x'); } }),
    );
    expect((await app.fetch(request('/'))).status).toBe(500);
  });

  it('rejects an invalid DSN at creation', () => {
    expect(() => errorReporter({ dsn: 'not a dsn' })).toThrow(TypeError);
    expect(() => errorReporter({ dsn: 'https://errors.example.com/42' })).toThrow(TypeError);
  });
});
