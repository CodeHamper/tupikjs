import { createApp, createModule } from '@tupik/core';
import { describe, expect, it } from 'vitest';
import { apiKey, errorReporter, generateApiKey, idempotency, logger, MemoryTtlStore } from '../index.js';
import { base64UrlEncode, signJwt, verifyJwt } from '../jwt.js';
import { harness, request } from './helpers.js';

/** Credential headers outside the exact default list: webhook tokens, signatures, custom auth headers. */
const CREDENTIAL_HEADERS = {
  'asaas-access-token': 'asaas-static-secret',
  'x-hub-signature-256': 'sha256=deadbeef',
  'stripe-signature': 't=1,v1=cafe',
  'x-session-id': 'session-secret',
  'x-access-token': 'jwt-secret',
};

describe('security review: header redaction', () => {
  it('logger redacts credential-like header names, not only the exact default list', async () => {
    const lines: string[] = [];
    const { app } = harness(logger({ sink: (line) => lines.push(line), includeHeaders: true }));
    await app.fetch(request('/', { headers: { ...CREDENTIAL_HEADERS, accept: 'json' } }));
    const entry = JSON.parse(lines[0] ?? '{}') as { headers: Record<string, string> };
    for (const name of Object.keys(CREDENTIAL_HEADERS)) expect(entry.headers[name]).toBe('[redacted]');
    expect(entry.headers['accept']).toBe('json');
  });

  it('errorReporter never ships credential-like headers to the collector', async () => {
    const bodies: string[] = [];
    const pending: Promise<unknown>[] = [];
    const app = createApp();
    app.register(
      createModule('', { access: 'public' })
        .use(errorReporter({ dsn: 'https://k@errors.example.com/1', fetch: async (_url, init) => (bodies.push(String(init.body)), new Response('{}')) }))
        .get('/fail', { handler: () => { throw new Error('boom'); } }),
    );
    await app.fetch(request('/fail', { headers: CREDENTIAL_HEADERS }), {}, { waitUntil: (promise) => void pending.push(promise) });
    await Promise.all(pending);
    for (const value of Object.values(CREDENTIAL_HEADERS)) expect(bodies.join('')).not.toContain(value);
  });
});

describe('security review: idempotency', () => {
  it('treats the same key with another query string as a different request (422), not a replay', async () => {
    let count = 0;
    const app = createApp();
    app.register(
      createModule('', { access: 'public' })
        .use(idempotency({ store: new MemoryTtlStore() }))
        .post('/transfer', { handler: () => ({ call: (count += 1) }) }),
    );
    const send = (query: string) => app.fetch(request('/transfer' + query, { method: 'POST', body: '{}', headers: { 'idempotency-key': 'k1' } }));
    expect((await send('?amount=1')).status).toBe(200);
    const other = await send('?amount=1000');
    expect(other.status).toBe(422);
    expect(count).toBe(1);
  });
});

describe('security review: apiKey expiry', () => {
  it('refuses a record whose expiresAt is not a finite number (fails closed)', async () => {
    const { key, hash } = await generateApiKey('tpk_');
    const keys = apiKey({ prefix: 'tpk_', lookup: () => ({ hash, principal: 'p', scopes: [], expiresAt: Number.NaN }) });
    const { app, calls } = harness(keys);
    expect((await app.fetch(request('/', { headers: { 'x-api-key': key } }))).status).toBe(401);
    expect(calls()).toBe(0);
  });
});

describe('security review: jwt crit header', () => {
  it('rejects a token with a crit header it cannot honor (RFC 7515 section 4.1.11)', async () => {
    const secret = 'tupik-test-secret-with-32-bytes!!';
    const token = await signJwt({ sub: 'u1' }, secret, { expiresInSec: 60, header: { crit: ['b64'], b64: false } });
    expect(token.split('.')[0]).toBe(base64UrlEncode(new TextEncoder().encode(JSON.stringify({ crit: ['b64'], b64: false, alg: 'HS256', typ: 'JWT' }))));
    expect(await verifyJwt(token, secret)).toMatchObject({ valid: false });
  });
});
