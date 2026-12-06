import { describe, expect, it } from 'vitest';
import { base64UrlDecode, base64UrlEncode, jwt, signJwt, verifyJwt } from '../jwt.js';
import { harness, request } from './helpers.js';

const SECRET = 'tupik-test-secret-with-32-bytes!!';
const OTHER = 'another-secret-also-32-bytes-long';
const NOW = () => Math.floor(Date.now() / 1000);

function bearer(token: string, header = 'authorization'): Request {
  return request('/', { headers: { [header]: 'Bearer ' + token } });
}

function encodeJson(value: unknown): string {
  return base64UrlEncode(new TextEncoder().encode(JSON.stringify(value)));
}

async function expectUnauthorized(response: Response, error = true): Promise<void> {
  expect(response.status).toBe(401);
  expect(response.headers.get('www-authenticate')).toBe(
    error ? 'Bearer realm="tupik", error="invalid_token"' : 'Bearer realm="tupik"',
  );
  const body = (await response.json()) as { code: string; message: string };
  expect(body.code).toBe('UNAUTHORIZED');
  expect(typeof body.message).toBe('string');
}

describe('signJwt / verifyJwt', () => {
  it('round-trips a payload with HS256 by default', async () => {
    const token = await signJwt({ sub: 'u1', role: 'admin', exp: 4_000_000_000 }, SECRET);
    const [head] = token.split('.');
    expect(JSON.parse(new TextDecoder().decode(base64UrlDecode(head ?? '')))).toEqual({ alg: 'HS256', typ: 'JWT' });

    const result = await verifyJwt(token, SECRET);
    expect(result).toEqual({
      valid: true,
      header: { alg: 'HS256', typ: 'JWT' },
      payload: { sub: 'u1', role: 'admin', exp: 4_000_000_000 },
    });
  });

  it.each(['HS384', 'HS512'] as const)('supports %s when allowed', async (algorithm) => {
    const token = await signJwt({ sub: 'x' }, SECRET, { algorithm, expiresInSec: 60 });
    const result = await verifyJwt(token, SECRET, { algorithms: [algorithm] });
    expect(result.valid).toBe(true);
    if (result.valid) {
      expect(result.payload['exp']).toBeGreaterThan(NOW());
      expect(typeof result.payload['iat']).toBe('number');
    }
  });

  it('rejects an algorithm that is not allowed', async () => {
    const token = await signJwt({ sub: 'x' }, SECRET, { algorithm: 'HS512' });
    await expect(verifyJwt(token, SECRET)).resolves.toEqual({ valid: false, reason: 'Algorithm not allowed' });
  });

  it('rejects a wrong secret, malformed tokens and invalid claims', async () => {
    const token = await signJwt({ sub: 'x' }, SECRET);
    await expect(verifyJwt(token, OTHER)).resolves.toMatchObject({ valid: false, reason: 'Invalid signature' });
    await expect(verifyJwt('a.b', SECRET)).resolves.toMatchObject({ valid: false, reason: 'Malformed token' });
    await expect(verifyJwt('a.b.c!', SECRET)).resolves.toMatchObject({ valid: false, reason: 'Malformed token' });
    await expect(verifyJwt('Zm9v.Zm9v.Zm9v', SECRET)).resolves.toMatchObject({ valid: false, reason: 'Malformed token' });

    const arrayPayload = encodeJson({ alg: 'HS256', typ: 'JWT' }) + '.' + encodeJson([1]) + '.sig';
    await expect(verifyJwt(arrayPayload, SECRET)).resolves.toMatchObject({ valid: false, reason: 'Malformed token' });

    const badExp = await signJwt({ exp: 'soon' }, SECRET);
    await expect(verifyJwt(badExp, SECRET)).resolves.toMatchObject({ valid: false, reason: 'Invalid exp claim' });
  });

  it('validates exp, nbf and iat with clock tolerance', async () => {
    const now = 1_700_000_000;
    const expired = await signJwt({ exp: now - 5 }, SECRET);
    await expect(verifyJwt(expired, SECRET, { now })).resolves.toMatchObject({ reason: 'Token expired' });
    await expect(verifyJwt(expired, SECRET, { now, clockToleranceSec: 10 })).resolves.toMatchObject({ valid: true });

    const future = await signJwt({ nbf: now + 30, exp: now + 600 }, SECRET);
    await expect(verifyJwt(future, SECRET, { now })).resolves.toMatchObject({ reason: 'Token not yet valid' });
    await expect(verifyJwt(future, SECRET, { now, clockToleranceSec: 30 })).resolves.toMatchObject({ valid: true });

    const issuedLater = await signJwt({ iat: now + 120, exp: now + 600 }, SECRET);
    await expect(verifyJwt(issuedLater, SECRET, { now })).resolves.toMatchObject({ reason: 'Token issued in the future' });
  });

  it('encodes and decodes base64url without padding, including non-ASCII', () => {
    const bytes = new TextEncoder().encode('ação ✓ ~~~?');
    const encoded = base64UrlEncode(bytes);
    expect(encoded).not.toMatch(/[+/=]/);
    expect(new TextDecoder().decode(base64UrlDecode(encoded))).toBe('ação ✓ ~~~?');
    expect(() => base64UrlDecode('a+b')).toThrow();
  });
});

describe('jwt middleware', () => {
  it('stores the payload in rawStore and calls the handler for a valid token', async () => {
    const token = await signJwt({ sub: 'user-1', exp: NOW() + 60 }, SECRET);
    const seen: unknown[] = [];
    const { app, calls } = harness(jwt({ secret: SECRET }), (ctx) => {
      seen.push(ctx.rawStore.get('jwt'), ctx.rawStore.get('jwt.claims'));
      return { ok: true };
    });

    const response = await app.fetch(bearer(token));
    expect(response.status).toBe(200);
    expect(calls()).toBe(1);
    expect(seen[0]).toMatchObject({ sub: 'user-1' });
    expect(seen[1]).toBe(seen[0]);
  });

  it('rejects a missing token with 401 by default', async () => {
    const { app, calls } = harness(jwt({ secret: SECRET }));
    await expectUnauthorized(await app.fetch(request('/')), false);
    expect(calls()).toBe(0);
  });

  it('rejects a non-Bearer authorization scheme', async () => {
    const { app, calls } = harness(jwt({ secret: SECRET }));
    await expectUnauthorized(await app.fetch(request('/', { headers: { authorization: 'Basic dTpw' } })), false);
    expect(calls()).toBe(0);
  });

  it('rejects an expired token', async () => {
    const token = await signJwt({ sub: 'u', exp: NOW() - 10 }, SECRET);
    const { app, calls } = harness(jwt({ secret: SECRET }));
    const response = await app.fetch(bearer(token));
    await expectUnauthorized(response);
    expect(calls()).toBe(0);
  });

  it('accepts an expired token within clockToleranceSec', async () => {
    const token = await signJwt({ sub: 'u', exp: NOW() - 10 }, SECRET);
    const { app } = harness(jwt({ secret: SECRET, clockToleranceSec: 60 }));
    expect((await app.fetch(bearer(token))).status).toBe(200);
  });

  it('rejects a tampered payload (invalid signature)', async () => {
    const token = await signJwt({ sub: 'user', role: 'user' }, SECRET, { expiresInSec: 60 });
    const [head, , sig] = token.split('.');
    const forged = [head, encodeJson({ sub: 'user', role: 'admin' }), sig].join('.');
    const { app, calls } = harness(jwt({ secret: SECRET }));
    await expectUnauthorized(await app.fetch(bearer(forged)));
    expect(calls()).toBe(0);
  });

  it('rejects alg "none" and algorithm switching', async () => {
    const none = encodeJson({ alg: 'none', typ: 'JWT' }) + '.' + encodeJson({ sub: 'admin' }) + '.';
    const { app, calls } = harness(jwt({ secret: SECRET }));
    await expectUnauthorized(await app.fetch(bearer(none)));

    const hs512 = await signJwt({ sub: 'x' }, SECRET, { algorithm: 'HS512', expiresInSec: 60 });
    await expectUnauthorized(await app.fetch(bearer(hs512)));
    expect(calls()).toBe(0);

    const allowed = harness(jwt({ secret: SECRET, algorithms: ['HS256', 'HS512'] }));
    expect((await allowed.app.fetch(bearer(hs512))).status).toBe(200);
  });

  it('continues without a payload when required is false and no token is sent', async () => {
    let stored: unknown = 'unset';
    const { app, calls } = harness(jwt({ secret: SECRET, required: false }), (ctx) => {
      stored = ctx.rawStore.get('jwt');
      return 'anonymous';
    });
    const response = await app.fetch(request('/'));
    expect(response.status).toBe(200);
    expect(calls()).toBe(1);
    expect(stored).toBeUndefined();
  });

  it('still rejects an invalid token when required is false', async () => {
    const { app } = harness(jwt({ secret: SECRET, required: false }));
    await expectUnauthorized(await app.fetch(bearer('not.a.jwt')));
  });

  it('reads the token from a custom header, with or without the Bearer prefix', async () => {
    const token = await signJwt({ sub: 'svc' }, SECRET, { expiresInSec: 60 });
    const { app, calls } = harness(jwt({ secret: SECRET, header: 'x-access-token' }));
    expect((await app.fetch(request('/', { headers: { 'x-access-token': token } }))).status).toBe(200);
    expect((await app.fetch(bearer(token, 'x-access-token'))).status).toBe(200);
    await expectUnauthorized(await app.fetch(bearer(token)), false);
    expect(calls()).toBe(2);
  });

  it('rejects an empty secret at construction', () => {
    expect(() => jwt({ secret: '' })).toThrow(TypeError);
  });

  it('enforces exp, audience, issuer and the kid map', async () => {
    const keys = { current: SECRET, previous: OTHER };
    const middleware = jwt({ secret: keys, audience: 'api', issuer: ['https://auth.example'] });
    const { app, calls } = harness(middleware);
    const claims = { sub: 'u', aud: ['web', 'api'], iss: 'https://auth.example' };

    const rotated = await signJwt(claims, OTHER, { expiresInSec: 60, header: { kid: 'previous' } });
    expect((await app.fetch(bearer(rotated))).status).toBe(200);
    await expectUnauthorized(await app.fetch(bearer(await signJwt(claims, SECRET, { header: { kid: 'current' } }))));
    await expectUnauthorized(await app.fetch(bearer(await signJwt({ ...claims, aud: 'web' }, SECRET, { expiresInSec: 60, header: { kid: 'current' } }))));
    expect(calls()).toBe(1);
  });
});

describe('jwt hardening', () => {
  const exp = 4_000_000_000;

  it('requires exp by default and allows opting out explicitly', async () => {
    const token = await signJwt({ sub: 'x' }, SECRET);
    await expect(verifyJwt(token, SECRET)).resolves.toEqual({ valid: false, reason: 'Missing exp claim' });
    await expect(verifyJwt(token, SECRET, { requireExp: false })).resolves.toMatchObject({ valid: true });
    const { app } = harness(jwt({ secret: SECRET, requireExp: false }));
    expect((await app.fetch(bearer(token))).status).toBe(200);
  });

  it('checks audience (string or array claim) and issuer', async () => {
    const token = await signJwt({ aud: ['a', 'b'], iss: 'me', exp }, SECRET);
    await expect(verifyJwt(token, SECRET, { audience: 'b', issuer: 'me' })).resolves.toMatchObject({ valid: true });
    await expect(verifyJwt(token, SECRET, { audience: ['x', 'a'] })).resolves.toMatchObject({ valid: true });
    await expect(verifyJwt(token, SECRET, { audience: 'c' })).resolves.toEqual({ valid: false, reason: 'Invalid audience' });
    await expect(verifyJwt(token, SECRET, { issuer: ['other'] })).resolves.toEqual({ valid: false, reason: 'Invalid issuer' });

    const bare = await signJwt({ exp }, SECRET);
    await expect(verifyJwt(bare, SECRET, { audience: 'a' })).resolves.toEqual({ valid: false, reason: 'Invalid audience' });
    await expect(verifyJwt(bare, SECRET, { issuer: 'me' })).resolves.toEqual({ valid: false, reason: 'Invalid issuer' });
    const single = await signJwt({ aud: 'a', exp }, SECRET);
    await expect(verifyJwt(single, SECRET, { audience: 'a' })).resolves.toMatchObject({ valid: true });
  });

  it('rejects HMAC secrets shorter than 32 bytes everywhere', async () => {
    expect(() => jwt({ secret: 'short' })).toThrow(/32 bytes/);
    expect(() => jwt({ secret: { k1: SECRET, k2: 'short' } })).toThrow(/32 bytes/);
    expect(() => jwt({ secret: {} })).toThrow(TypeError);
    await expect(signJwt({ exp }, 'short')).rejects.toThrow(/32 bytes/);
    await expect(verifyJwt('a.b.c', 'short')).rejects.toThrow(/32 bytes/);
    // 32 bytes counted in UTF-8, not in characters.
    expect(() => jwt({ secret: 'ç'.repeat(16) })).not.toThrow();
  });

  it('selects the key by kid and rejects an unknown or missing kid when a map is used', async () => {
    const keys = { k1: SECRET, k2: OTHER };
    const signed = await signJwt({ exp }, OTHER, { header: { kid: 'k2' } });
    await expect(verifyJwt(signed, keys)).resolves.toMatchObject({ valid: true });
    const wrongKey = await signJwt({ exp }, SECRET, { header: { kid: 'k2' } });
    await expect(verifyJwt(wrongKey, keys)).resolves.toEqual({ valid: false, reason: 'Invalid signature' });
    const unknown = await signJwt({ exp }, SECRET, { header: { kid: 'k9' } });
    await expect(verifyJwt(unknown, keys)).resolves.toEqual({ valid: false, reason: 'Unknown key id' });
    const noKid = await signJwt({ exp }, SECRET);
    await expect(verifyJwt(noKid, keys)).resolves.toEqual({ valid: false, reason: 'Unknown key id' });
    const proto = await signJwt({ exp }, SECRET, { header: { kid: 'toString' } });
    await expect(verifyJwt(proto, keys)).resolves.toEqual({ valid: false, reason: 'Unknown key id' });
  });

  it('answers a rejected token with a generic message, not the exact failure reason', async () => {
    const expired = await signJwt({ exp: 1_000 }, SECRET);
    const { app, calls } = harness(jwt({ secret: SECRET }));
    const response = await app.fetch(bearer(expired));
    await expectUnauthorized(response.clone());
    const body = (await response.json()) as { message: string };
    expect(body.message).toBe('Invalid token');
    expect(calls()).toBe(0);
  });
});
