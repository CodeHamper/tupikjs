import { createApp, createModule } from '@tupik/core';
import { describe, expect, it } from 'vitest';
import * as barrel from '../index.js';
import { compress, cors, helmet, jwt, logger, rateLimit, signJwt, verifyJwt } from '../index.js';
import { harness, request } from './helpers.js';

const BIG_TEXT = 'x'.repeat(4096);
const S = 'edge-case-secret-of-thirty-two-b';

describe('package barrel', () => {
  it('exports every middleware and helper', () => {
    expect(Object.keys(barrel).sort()).toEqual([
      'CloudflareRateLimitStore',
      'D1SessionStore',
      'D1TtlStore',
      'DurableObjectRateLimitStore',
      'IDEMPOTENCY_WITHOUT_PRINCIPAL_TAG',
      'IdempotencyKeyReusedError',
      'KVSessionStore',
      'KVTtlStore',
      'MemorySessionStore',
      'MemoryStore',
      'MemoryTtlStore',
      'RATE_LIMITED_TAG',
      'RateLimitDurableObject',
      'apiKey',
      'assertPublicHttpsUrl',
      'audit',
      'base64UrlDecode',
      'base64UrlEncode',
      'basicAuth',
      'bodyLimit',
      'cacheControl',
      'captcha',
      'clientIp',
      'compress',
      'cookies',
      'cors',
      'csrf',
      'deriveHmacKey',
      'edgeCache',
      'errorReporter',
      'etag',
      'generateApiKey',
      'getClientIp',
      'getRawBody',
      'getSignal',
      'getTenantId',
      'getTraceparent',
      'hashApiKey',
      'helmet',
      'idempotency',
      'ipAllow',
      'isBlockedIpAddress',
      'isPublicHttpsUrl',
      'jwt',
      'locale',
      'logger',
      'maintenance',
      'onceInBatch',
      'parseCookies',
      'rateLimit',
      'requestId',
      'resolveClientIp',
      'serializeCookie',
      'session',
      'setTraceAttributes',
      'signJwt',
      'tenant',
      'timeout',
      'timing',
      'tracing',
      'verifyJwt',
      'webhookSignature',
    ]);
  });
});

describe('composition', () => {
  it('stacks every middleware on one app via app.use', async () => {
    const lines: string[] = [];
    const token = await signJwt({ sub: 'u1' }, S, { expiresInSec: 60 });
    const app = createApp();
    app
      .use(logger({ sink: (line) => lines.push(line) }))
      .use(helmet())
      .use(cors({ origin: ['https://a.example'] }))
      .use(rateLimit({ windowMs: 1_000, limit: 10, keyGenerator: () => 'client' }))
      .use(compress({ threshold: 16 }))
      .use(jwt({ secret: S }));
    app.register(createModule('', { access: 'public' }).get('/me', { handler: (ctx) => ({ claims: ctx.rawStore.get('jwt'), pad: BIG_TEXT }) }));

    const response = await app.fetch(
      request('/me', {
        headers: { authorization: 'Bearer ' + token, origin: 'https://a.example', 'accept-encoding': 'gzip' },
      }),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get('content-encoding')).toBe('gzip');
    expect(response.headers.get('access-control-allow-origin')).toBe('https://a.example');
    expect(response.headers.get('x-frame-options')).toBe('DENY');
    expect(response.headers.get('ratelimit-remaining')).toBe('9');
    expect(response.headers.get('vary')).toBe('origin, accept-encoding');
    const text = await new Response(response.body?.pipeThrough(new DecompressionStream('gzip'))).text();
    expect(JSON.parse(text)).toMatchObject({ claims: { sub: 'u1' } });
    expect(JSON.parse(lines[0] ?? '')).toMatchObject({ path: '/me', status: 200 });
  });
});

describe('void responses from inner middleware', () => {
  it('helmet and cors still decorate the engine-made 204', async () => {
    const app = createApp();
    app.register(
      createModule('', { access: 'public' })
        .use(helmet({ contentSecurityPolicy: "default-src 'self'" }))
        .use(cors())
        .use(rateLimit({ windowMs: 1_000, limit: 5, keyGenerator: () => 'client' }))
        .use(compress())
        .use(async () => undefined)
        .get('/', { handler: () => 'unreachable' }),
    );
    const response = await app.fetch(request('/', { headers: { origin: 'https://x.example', 'accept-encoding': 'gzip' } }));
    expect(response.status).toBe(204);
    expect(response.headers.get('x-frame-options')).toBe('DENY');
    expect(response.headers.get('content-security-policy')).toBe("default-src 'self'");
    expect(response.headers.get('access-control-allow-origin')).toBe('*');
    expect(response.headers.get('ratelimit-limit')).toBe('5');
  });
});

describe('option validation', () => {
  it('rateLimit rejects a non-positive window or negative limit', () => {
    expect(() => rateLimit({ windowMs: 0, limit: 1, trust: 'cloudflare' })).toThrow(TypeError);
    expect(() => rateLimit({ windowMs: 1_000, limit: -1, trust: 'cloudflare' })).toThrow(TypeError);
  });
});

describe('compress edge cases', () => {
  it('skips a declared content-length below the threshold or invalid', async () => {
    for (const length of ['10', 'abc']) {
      const original = new Response(BIG_TEXT, { headers: { 'content-length': length, 'content-type': 'text/plain' } });
      const response = await harness(compress(), () => original).app.fetch(
        request('/', { headers: { 'accept-encoding': 'gzip' } }),
      );
      expect(response).toBe(original);
    }
  });

  it('skips partial content and treats an invalid q as 0', async () => {
    const partial = new Response(BIG_TEXT, { status: 206, headers: { 'content-type': 'text/plain' } });
    expect(
      await harness(compress(), () => partial).app.fetch(request('/', { headers: { 'accept-encoding': 'gzip' } })),
    ).toBe(partial);

    const response = await harness(compress(), () => BIG_TEXT).app.fetch(
      request('/', { headers: { 'accept-encoding': 'gzip;q=abc, , deflate;level=1' } }),
    );
    expect(response.headers.get('content-encoding')).toBe('deflate');
  });

  it('keeps a weak ETag as is', async () => {
    const response = await harness(compress(), () =>
      new Response(BIG_TEXT, { headers: { etag: 'W/"v1"', 'content-type': 'text/html' } }),
    ).app.fetch(request('/', { headers: { 'accept-encoding': 'gzip' } }));
    expect(response.headers.get('etag')).toBe('W/"v1"');
  });
});

describe('jwt edge cases', () => {
  it('rejects non-numeric nbf/iat and keeps a provided iat with expiresInSec', async () => {
    const badNbf = await signJwt({ nbf: 'x', exp: 4_000_000_000 }, S);
    await expect(verifyJwt(badNbf, S)).resolves.toMatchObject({ reason: 'Invalid nbf claim' });
    const badIat = await signJwt({ iat: null, exp: 4_000_000_000 }, S);
    await expect(verifyJwt(badIat, S)).resolves.toMatchObject({ reason: 'Invalid iat claim' });

    const token = await signJwt({ iat: 100 }, S, { expiresInSec: 50, header: { kid: 'k1' } });
    const result = await verifyJwt(token, S, { now: 120 });
    expect(result).toMatchObject({ valid: true, header: { kid: 'k1', alg: 'HS256' }, payload: { iat: 100, exp: 150 } });
  });

  it('rejects a header without alg and a bad signature encoding', async () => {
    const token = await signJwt({ sub: 'x' }, S, { expiresInSec: 60 });
    const [, body, sig] = token.split('.');
    const noAlg = btoa('{"typ":"JWT"}').replace(/=+$/, '') + '.' + body + '.' + sig;
    await expect(verifyJwt(noAlg, S)).resolves.toMatchObject({ reason: 'Malformed token' });
    const [head] = token.split('.');
    await expect(verifyJwt(head + '.' + body + '.a', S)).resolves.toMatchObject({ reason: 'Malformed token' });
  });

  it('reuses the imported key across requests', async () => {
    const token = await signJwt({ sub: 'x' }, S, { expiresInSec: 60 });
    const { app } = harness(jwt({ secret: S }));
    for (let index = 0; index < 3; index += 1) {
      expect((await app.fetch(request('/', { headers: { authorization: 'Bearer ' + token } }))).status).toBe(200);
    }
  });
});

describe('logger edge cases', () => {
  it('logs a non-Error throw and a path with a fragment-free query', async () => {
    const lines: string[] = [];
    const { app } = harness(logger({ sink: (line) => lines.push(line) }), () => {
      throw 'plain';
    });
    await app.fetch(request('/?a=1'));
    expect(JSON.parse(lines[0] ?? '')).toMatchObject({ level: 'error', error: 'plain', path: '/' });
  });
});
