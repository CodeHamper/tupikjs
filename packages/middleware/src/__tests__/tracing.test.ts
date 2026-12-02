import { classify, createApp, createModule } from '@tupik/core';
import type { StandardSchemaV1, TupikContext } from '@tupik/core';
import { describe, expect, it } from 'vitest';
import { getTraceparent, setTraceAttributes, tenant, tracing } from '../index.js';
import type { TracingMiddlewareOptions } from '../index.js';
import type { SpanContextLike, SpanLike, TracerLike } from '@tupik/infra';
import { sha256Hex } from '../crypto.js';
import { request } from './helpers.js';
import type { Middleware } from './helpers.js';

const TRACE_ID = '4bf92f3577b34da6a3ce929d0e0e4736';
const PARENT_SPAN = '00f067aa0ba902b7';
const OWN_SPAN = 'b7ad6b7169203331';

interface FakeSpan extends SpanLike {
  name: string;
  options: { attributes?: Record<string, unknown>; kind?: number; links?: readonly { context: SpanContextLike }[] } | undefined;
  parent: unknown;
  attributes: Record<string, unknown>;
  status: { code: number; message?: string } | undefined;
  exceptions: unknown[];
  ended: number;
}

function fakeTracer(): { tracer: TracerLike; spans: FakeSpan[] } {
  const spans: FakeSpan[] = [];
  return {
    spans,
    tracer: {
      startSpan(name, options, parent) {
        const span: FakeSpan = {
          name,
          options,
          parent,
          attributes: {},
          status: undefined,
          exceptions: [],
          ended: 0,
          setAttribute(key, value) {
            span.attributes[key] = value;
          },
          setStatus(status) {
            span.status = status;
          },
          recordException(error) {
            span.exceptions.push(error);
          },
          spanContext: () => ({ traceId: TRACE_ID, spanId: OWN_SPAN, traceFlags: 1 }),
          end() {
            span.ended += 1;
          },
        };
        spans.push(span);
        return span;
      },
    },
  };
}

/** Minimal synchronous Standard Schema (no shape: response stripping stays off). */
function schema<T>(): StandardSchemaV1<unknown, T> {
  return { '~standard': { version: 1, vendor: 'test', validate: (value) => ({ value: value as T }) } };
}

interface User {
  id: string;
  email: string;
  diagnosis: string;
  passwordHash: string;
  plan: string;
}

const UserSchema = classify(schema<User>(), { email: 'pii', diagnosis: 'health', passwordHash: 'secret' });

type Ctx = TupikContext<Record<string, unknown>, Record<string, unknown>>;

function build(options: Partial<TracingMiddlewareOptions> = {}, extra?: Middleware) {
  const { tracer, spans } = fakeTracer();
  const app = createApp<Record<string, unknown>, { id: string }>({
    authenticate: (ctx) => (ctx.req.headers.get('authorization') === 'Bearer ok' ? { id: 'user-42' } : null),
  });
  app.use(tracing({ tracer, app, ...options }));
  const base = createModule('', { access: 'public' });
  if (extra !== undefined) base.use(extra);
  const users = createModule('/users', { access: 'authenticated' })
    .get('/:id', {
      schema: { response: { 200: UserSchema } },
      handler: (ctx: Ctx) => {
        setTraceAttributes(ctx, {
          'app.plan': 'pro',
          'user.email': 'maria@example.com',
          patient: { diagnosis: 'flu', visits: 2 },
          'app.token': 'abc',
        });
        return { id: String((ctx.params as { id: string }).id), plan: 'pro' };
      },
    });
  const module = base
    .get('/boom', {
      handler: () => {
        throw new Error('db failed for maria@example.com');
      },
    })
    .get('/fail', { handler: (ctx: Ctx) => new Response('no', { status: 503, headers: { 'x-ctx': String(ctx.req.method) } }) })
    .get('/parent', { handler: (ctx: Ctx) => ({ traceparent: getTraceparent(ctx) ?? null }) });
  app.register(module, users);
  return { app, spans };
}

describe('tracing', () => {
  it('opens one SERVER span per request named by the route template, never the raw URL', async () => {
    const { app, spans } = build();
    const response = await app.fetch(request('/users/123?email=maria@example.com&token=x', { headers: { authorization: 'Bearer ok', cookie: 'sid=1' } }));
    expect(response.status).toBe(200);
    expect(spans).toHaveLength(1);
    const span = spans[0];
    expect(span?.name).toBe('GET /users/:id');
    expect(span?.options?.kind).toBe(1);
    expect(span?.options?.attributes).toEqual({ 'http.request.method': 'GET', 'http.route': '/users/:id', 'url.scheme': 'http' });
    expect(span?.attributes['http.response.status_code']).toBe(200);
    expect(span?.ended).toBe(1);
    const everything = JSON.stringify(span);
    for (const leak of ['123', 'maria', 'token=x', 'Bearer', 'sid=1']) expect(everything).not.toContain(leak);
  });

  it('cleans user attributes: default keys, and the pii/health/secret fields of the route', async () => {
    const { app, spans } = build();
    await app.fetch(request('/users/1', { headers: { authorization: 'Bearer ok' } }));
    expect(spans[0]?.attributes).toMatchObject({
      'app.plan': 'pro',
      'user.email': '[redacted]',
      'patient.diagnosis': '[redacted]',
      'patient.visits': 2,
      'app.token': '[redacted]',
    });
  });

  it('adds the principal only as a salted hash, when configured', async () => {
    const plain = build();
    await plain.app.fetch(request('/users/1', { headers: { authorization: 'Bearer ok' } }));
    expect(plain.spans[0]?.attributes['user.hash']).toBeUndefined();

    const hashed = build({ principal: { salt: 'pepper' } });
    await hashed.app.fetch(request('/users/1', { headers: { authorization: 'Bearer ok' } }));
    expect(hashed.spans[0]?.attributes['user.hash']).toBe(await sha256Hex('pepper:user-42'));
    expect(JSON.stringify(hashed.spans[0])).not.toContain('user-42');
  });

  it('records the verified tenant id', async () => {
    const { app, spans } = build({}, tenant({ from: 'header', verify: (_ctx, id) => ({ id }) }));
    await app.fetch(request('/fail', { headers: { 'x-workspace-id': 'acme' } }));
    expect(spans[0]?.attributes['tenant.id']).toBe('acme');
  });

  it('marks 5xx responses as errors without a message', async () => {
    const { app, spans } = build();
    expect((await app.fetch(request('/fail'))).status).toBe(503);
    expect(spans[0]?.attributes['http.response.status_code']).toBe(503);
    expect(spans[0]?.status).toEqual({ code: 2 });
  });

  it('on a thrown error records only its type (the message may carry personal data)', async () => {
    const { app, spans } = build();
    const response = await app.fetch(request('/boom'));
    expect(response.status).toBe(500);
    const span = spans[0];
    expect(span?.attributes['error.type']).toBe('Error');
    expect(span?.attributes['http.response.status_code']).toBe(500);
    expect(span?.exceptions).toEqual([]);
    expect(JSON.stringify(span)).not.toContain('maria');
    expect(span?.ended).toBe(1);
  });

  it('records a 4xx thrown by the route (401 from access) without marking the span as an error', async () => {
    const { app, spans } = build();
    expect((await app.fetch(request('/users/1'))).status).toBe(401);
    expect(spans[0]?.attributes['http.response.status_code']).toBe(401);
    expect(spans[0]?.status).toBeUndefined();
    expect(spans[0]?.attributes['error.type']).toBeUndefined();
  });

  it('names unmatched requests by method only', async () => {
    const { app, spans } = build();
    expect((await app.fetch(request('/nope/123'))).status).toBe(404);
    expect(spans[0]?.name).toBe('GET');
    expect(spans[0]?.options?.attributes?.['http.route']).toBeUndefined();
    expect(spans[0]?.attributes['http.response.status_code']).toBe(404);
  });

  it('normalizes unknown methods to _OTHER', async () => {
    const { app, spans } = build();
    await app.fetch(request('/fail', { method: 'PURGE' }));
    expect(spans[0]?.options?.attributes?.['http.request.method']).toBe('_OTHER');
  });

  describe('W3C traceparent', () => {
    const header = `00-${TRACE_ID}-${PARENT_SPAN}-01`;

    it('links the incoming parent by default (no OTel API needed)', async () => {
      const { app, spans } = build();
      await app.fetch(request('/fail', { headers: { traceparent: header } }));
      expect(spans[0]?.options?.links).toEqual([{ context: { traceId: TRACE_ID, spanId: PARENT_SPAN, traceFlags: 1, isRemote: true } }]);
      expect(spans[0]?.parent).toBeUndefined();
    });

    it('passes the parent through parentContext (e.g. trace.setSpanContext)', async () => {
      const { app, spans } = build({ parentContext: (parent) => ({ wrapped: parent.spanId }) });
      await app.fetch(request('/fail', { headers: { traceparent: header } }));
      expect(spans[0]?.parent).toEqual({ wrapped: PARENT_SPAN });
      expect(spans[0]?.options?.links).toBeUndefined();
    });

    it('ignores an invalid header', async () => {
      const { app, spans } = build();
      await app.fetch(request('/fail', { headers: { traceparent: 'garbage' } }));
      expect(spans[0]?.options?.links).toBeUndefined();
    });

    it('exposes the current span as traceparent for outgoing calls', async () => {
      const { app } = build();
      const body = (await (await app.fetch(request('/parent'))).json()) as { traceparent: string };
      expect(body.traceparent).toBe(`00-${TRACE_ID}-${OWN_SPAN}-01`);
    });
  });

  it('is a pass-through without a tracer, and the helpers are no-ops', async () => {
    const app = createApp();
    app.use(tracing({ app }));
    app.register(
      createModule('', { access: 'public' }).get('/', {
        handler: (ctx: Ctx) => {
          setTraceAttributes(ctx, { a: 1 });
          return { traceparent: getTraceparent(ctx) ?? null };
        },
      }),
    );
    expect(await (await app.fetch(request('/'))).json()).toEqual({ traceparent: null });
  });

  it('never breaks the request when the tracer throws', async () => {
    const app = createApp();
    const tracer: TracerLike = {
      startSpan: () => {
        throw new Error('exporter down');
      },
    };
    app.use(tracing({ tracer, app }));
    app.register(createModule('', { access: 'public' }).get('/', { handler: () => ({ ok: true }) }));
    expect((await app.fetch(request('/'))).status).toBe(200);
  });
});

describe('tracing with derived schemas', () => {
  it('redacts the classified fields of a list or extended schema built from a classified one', async () => {
    const { z } = await import('zod');
    const Patient = classify(z.object({ id: z.string(), cpf: z.string() }), { cpf: 'pii' });
    const { tracer, spans } = fakeTracer();
    const app = createApp();
    app.use(tracing({ tracer, app }));
    app.register(
      createModule('', { access: 'public' })
        .get('/patients', {
          schema: { response: { 200: z.array(Patient.extend({ room: z.string() })) } },
          handler: (ctx: Ctx) => {
            setTraceAttributes(ctx, { 'patient.cpf': '123.456.789-00', 'patient.room': '12' });
            return [];
          },
        }),
    );
    await app.fetch(request('/patients'));
    expect(spans[0]?.attributes).toMatchObject({ 'patient.cpf': '[redacted]', 'patient.room': '12' });
  });
});
