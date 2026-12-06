import { describe, expect, it } from 'vitest';
import { cors } from '../cors.js';
import { harness, request } from './helpers.js';

const ORIGIN = 'https://app.example';

function preflight(origin: string, method = 'PUT', headers?: string): Request {
  const init: Record<string, string> = { origin, 'access-control-request-method': method };
  if (headers !== undefined) init['access-control-request-headers'] = headers;
  return request('/', { method: 'OPTIONS', headers: init });
}

describe('cors — preflight', () => {
  it('answers 204 with default methods and echoed headers without calling the handler', async () => {
    const { app, calls } = harness(cors());
    const response = await app.fetch(preflight(ORIGIN, 'PUT', 'x-token, content-type'));

    expect(response.status).toBe(204);
    expect(response.headers.get('access-control-allow-origin')).toBe('*');
    expect(response.headers.get('access-control-allow-methods')).toBe('GET,HEAD,PUT,PATCH,POST,DELETE');
    expect(response.headers.get('access-control-allow-headers')).toBe('x-token, content-type');
    expect(response.headers.get('vary')).toContain('access-control-request-headers');
    expect(response.headers.has('access-control-allow-credentials')).toBe(false);
    expect(response.headers.has('access-control-max-age')).toBe(false);
    expect(calls()).toBe(0);
  });

  it('uses configured methods, headers, max-age and credentials', async () => {
    const { app } = harness(
      cors({
        origin: [ORIGIN],
        methods: ['GET', 'POST'],
        allowedHeaders: ['authorization'],
        credentials: true,
        maxAge: 600,
      }),
    );
    const response = await app.fetch(preflight(ORIGIN, 'POST', 'x-other'));

    expect(response.status).toBe(204);
    expect(response.headers.get('access-control-allow-origin')).toBe(ORIGIN);
    expect(response.headers.get('access-control-allow-methods')).toBe('GET,POST');
    expect(response.headers.get('access-control-allow-headers')).toBe('authorization');
    expect(response.headers.get('access-control-allow-credentials')).toBe('true');
    expect(response.headers.get('access-control-max-age')).toBe('600');
    expect(response.headers.get('vary')).toContain('origin');
  });

  it('omits allow-origin for a disallowed origin but still short-circuits', async () => {
    const { app, calls } = harness(cors({ origin: [ORIGIN] }));
    const response = await app.fetch(preflight('https://evil.example'));

    expect(response.status).toBe(204);
    expect(response.headers.has('access-control-allow-origin')).toBe(false);
    expect(calls()).toBe(0);
  });

  it('treats an OPTIONS request without access-control-request-method as a normal request', async () => {
    const { app, calls } = harness(cors(), () => 'options-handler');
    const response = await app.fetch(request('/', { method: 'OPTIONS', headers: { origin: ORIGIN } }));

    expect(calls()).toBe(1);
    await expect(response.text()).resolves.toBe('options-handler');
    expect(response.headers.get('access-control-allow-origin')).toBe('*');
  });
});

describe('cors — simple requests', () => {
  it('adds allow-origin "*" without vary and calls the handler', async () => {
    const { app, calls } = harness(cors());
    const response = await app.fetch(request('/', { headers: { origin: ORIGIN } }));

    expect(calls()).toBe(1);
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ ok: true });
    expect(response.headers.get('access-control-allow-origin')).toBe('*');
    expect(response.headers.has('vary')).toBe(false);
  });

  it('reflects an origin accepted by a predicate and adds vary: origin', async () => {
    const { app } = harness(cors({ origin: (origin) => origin.endsWith('.example') }));
    const response = await app.fetch(request('/', { headers: { origin: ORIGIN } }));

    expect(response.headers.get('access-control-allow-origin')).toBe(ORIGIN);
    expect(response.headers.get('vary')).toBe('origin');
  });

  it('matches a single configured origin string', async () => {
    const { app } = harness(cors({ origin: ORIGIN, exposedHeaders: ['x-total', 'x-page'], credentials: true }));
    const response = await app.fetch(request('/', { headers: { origin: ORIGIN } }));

    expect(response.headers.get('access-control-allow-origin')).toBe(ORIGIN);
    expect(response.headers.get('access-control-expose-headers')).toBe('x-total,x-page');
    expect(response.headers.get('access-control-allow-credentials')).toBe('true');
  });

  it('does not add allow-origin for a disallowed origin and does not block', async () => {
    const { app, calls } = harness(cors({ origin: [ORIGIN] }));
    const response = await app.fetch(request('/', { headers: { origin: 'https://evil.example' } }));

    expect(calls()).toBe(1);
    expect(response.status).toBe(200);
    expect(response.headers.has('access-control-allow-origin')).toBe(false);
    expect(response.headers.get('vary')).toBe('origin');
  });

  it('skips origin reflection when the request has no Origin header', async () => {
    const { app, calls } = harness(cors({ origin: [ORIGIN] }));
    const response = await app.fetch(request('/'));

    expect(calls()).toBe(1);
    expect(response.headers.has('access-control-allow-origin')).toBe(false);
  });

  it('adds headers to a raw Response returned by the handler and merges vary', async () => {
    const { app } = harness(cors({ origin: [ORIGIN] }), () =>
      new Response('raw', { headers: { vary: 'accept-encoding' } }),
    );
    const response = await app.fetch(request('/', { headers: { origin: ORIGIN } }));

    expect(response.headers.get('access-control-allow-origin')).toBe(ORIGIN);
    expect(response.headers.get('vary')).toBe('accept-encoding, origin');
  });

  it('copies an immutable Response before adding headers', async () => {
    const immutable = Response.error();
    const original = new Response('upstream', { status: 202 });
    // Emulate a fetch() result whose headers are frozen (guard "immutable").
    Object.defineProperty(original, 'headers', { value: immutable.headers });
    const { app } = harness(cors(), () => original);
    const response = await app.fetch(request('/', { headers: { origin: ORIGIN } }));

    expect(response).not.toBe(original);
    expect(response.status).toBe(202);
    expect(response.headers.get('access-control-allow-origin')).toBe('*');
    await expect(response.text()).resolves.toBe('upstream');
  });
});

describe('cors — hardening', () => {
  it("throws at creation for origin '*' (explicit or default) with credentials", () => {
    expect(() => cors({ credentials: true })).toThrow(/credentials/);
    expect(() => cors({ origin: '*', credentials: true })).toThrow(TypeError);
  });

  it("refuses the 'null' origin by default, even when a predicate accepts everything", async () => {
    for (const origin of [() => true, ['null', ORIGIN]] as const) {
      const { app } = harness(cors({ origin, credentials: true }));
      const response = await app.fetch(request('/', { headers: { origin: 'null' } }));
      expect(response.headers.has('access-control-allow-origin')).toBe(false);
      expect(response.headers.has('access-control-allow-credentials')).toBe(false);
      expect(response.headers.get('vary')).toContain('origin');
    }
  });

  it("allows the 'null' origin only with allowNullOrigin", async () => {
    const { app } = harness(cors({ origin: ['null'], allowNullOrigin: true }));
    const response = await app.fetch(request('/', { headers: { origin: 'null' } }));
    expect(response.headers.get('access-control-allow-origin')).toBe('null');
  });

  it('sends vary: origin whenever it reflects, on preflight and on raw responses', async () => {
    const { app } = harness(cors({ origin: (value) => value.endsWith('.example') }), () => new Response('raw'));
    const actual = await app.fetch(request('/', { headers: { origin: ORIGIN } }));
    expect(actual.headers.get('access-control-allow-origin')).toBe(ORIGIN);
    expect(actual.headers.get('vary')).toBe('origin');
    const pre = await app.fetch(preflight(ORIGIN));
    expect(pre.headers.get('vary')).toContain('origin');
  });

  it('passes a network-error response (status 0) through without a 500', async () => {
    const { app } = harness(cors({ origin: [ORIGIN] }), () => Response.error());
    const response = await app.fetch(request('/', { headers: { origin: ORIGIN } }));
    expect(response.type).toBe('error');
  });
});
