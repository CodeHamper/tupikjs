import { describe, expect, it } from 'vitest';
import { base64UrlDecode, base64UrlEncode, csrf, deriveHmacKey, jwt, signJwt, verifyJwt } from '../index.js';
import { harness, request } from './helpers.js';

const SECRET = 'tupik-test-secret-with-32-bytes!!';
const PAYLOAD = { sub: 'u1', exp: 4_000_000_000 };
const encoder = new TextEncoder();

/** Tokens signed before `keyContext` existed: the default derivation must keep reading and writing them. */
const ISSUED = {
  HS256: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1MSIsImV4cCI6NDAwMDAwMDAwMH0.EL1HmPis8m8Z2AjkHKI4wtJI7e-wTg-v9QaOHkH9D_8',
  HS384: 'eyJhbGciOiJIUzM4NCIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1MSIsImV4cCI6NDAwMDAwMDAwMH0.EWZfT-D3H0c7Laj_TJsMK35cwxTWfAoj2SvbRSHElKFIVvvRWxEcwaOx6n987zBh',
  HS512: 'eyJhbGciOiJIUzUxMiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1MSIsImV4cCI6NDAwMDAwMDAwMH0.Ljrxw6X5wH6jdfKyZwXE-19J9LWE3IoFmuO9XAU3U2uu6Gq736MSdsvAeEo9RJPmeaCfv8kcex-My93w0PxF_w',
} as const;
const ISSUED_CSRF = 'fkPl3JfcEuhpQe4o4H8j0nosmDhGWqP7Mg0vHUvpGpk.2xPbI54HNQP1alir7fUTaKRBTOwvwVRWVpTX-IL_ck0';

async function mac(key: CryptoKey, message: string): Promise<string> {
  return base64UrlEncode(new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(message))));
}

function postCsrf(token: string): Request {
  return request('/', { method: 'POST', headers: { cookie: `__Host-tupik_csrf=${token}`, 'x-csrf-token': token } });
}

async function csrfStatus(token: string, keyContext?: string): Promise<number> {
  const { app } = harness(csrf({ secret: SECRET, ...(keyContext === undefined ? {} : { keyContext }) }));
  return (await app.fetch(postCsrf(token))).status;
}

async function issueCsrf(keyContext: string): Promise<string> {
  const { app } = harness(csrf({ secret: SECRET, keyContext }));
  const [cookie = ''] = (await app.fetch(request('/'))).headers.getSetCookie();
  return cookie.slice(cookie.indexOf('=') + 1, cookie.indexOf(';'));
}

describe('without keyContext', () => {
  it.each(['HS256', 'HS384', 'HS512'] as const)('%s tokens issued before still verify, and new ones are identical', async (algorithm) => {
    await expect(verifyJwt(ISSUED[algorithm], SECRET, { algorithms: [algorithm] })).resolves.toMatchObject({ valid: true, payload: PAYLOAD });
    await expect(signJwt(PAYLOAD, SECRET, { algorithm })).resolves.toBe(ISSUED[algorithm]);
  });

  it('a CSRF token issued before still verifies', async () => {
    await expect(csrfStatus(ISSUED_CSRF)).resolves.toBe(200);
  });
});

describe('deriveHmacKey', () => {
  // Computed with an independent HKDF (RFC 5869) and HMAC implementation.
  it.each([
    ['SHA-256', 'fsbweQ8wqVfkPIbLkbsoYvX-hmU-oUPH8bRMuRYSs4U'],
    ['SHA-384', 'hyIr0CxuLLUPY-49M2KqB9yIfG33jXGOJW0HLokRcNkicQhxA1u1Hl30Da7m_164'],
    ['SHA-512', 'L4_RU9_afj1bKGFHLX9-X5IqcQrbLfnLb8rHxqVyzCrdTRhNwdGvs5_gEW2xukMSjZXPJ5Y4sAioKCeYtWAUOQ'],
  ] as const)('gives the known key for %s', async (hash, expected) => {
    await expect(mac(await deriveHmacKey(SECRET, 'jwt', hash), 'message')).resolves.toBe(expected);
  });

  it('uses SHA-256 by default and gives a key that signs, verifies and cannot be exported', async () => {
    const key = await deriveHmacKey(SECRET, 'jwt');
    expect(key.algorithm).toMatchObject({ name: 'HMAC', hash: { name: 'SHA-256' } });
    expect([...key.usages].sort()).toEqual(['sign', 'verify']);
    expect(key.extractable).toBe(false);
  });

  it('another context or another secret gives another key', async () => {
    const macs = await Promise.all([
      deriveHmacKey(SECRET, 'jwt').then((key) => mac(key, 'm')),
      deriveHmacKey(SECRET, 'csrf').then((key) => mac(key, 'm')),
      deriveHmacKey(SECRET + '!', 'jwt').then((key) => mac(key, 'm')),
    ]);
    expect(new Set(macs).size).toBe(3);
  });

  it('refuses a short secret, an empty context and an unknown hash', async () => {
    await expect(deriveHmacKey('short', 'jwt')).rejects.toThrow(/at least 32 bytes/);
    await expect(deriveHmacKey(SECRET, '')).rejects.toThrow(/non-empty/);
    // @ts-expect-error not an accepted hash
    await expect(deriveHmacKey(SECRET, 'jwt', 'SHA-1')).rejects.toThrow(/hash must be/);
  });
});

describe('keyContext', () => {
  it.each(['HS256', 'HS384', 'HS512'] as const)('%s: verifies with the same context only', async (algorithm) => {
    const token = await signJwt(PAYLOAD, SECRET, { algorithm, keyContext: 'access' });
    const verify = (options: { keyContext?: string }) => verifyJwt(token, SECRET, { algorithms: [algorithm], ...options });
    await expect(verify({ keyContext: 'access' })).resolves.toMatchObject({ valid: true });
    await expect(verify({ keyContext: 'refresh' })).resolves.toEqual({ valid: false, reason: 'Invalid signature' });
    await expect(verify({})).resolves.toEqual({ valid: false, reason: 'Invalid signature' });
  });

  it('a token signed without a context is refused where one is set', async () => {
    await expect(verifyJwt(ISSUED.HS256, SECRET, { keyContext: 'access' })).resolves.toEqual({ valid: false, reason: 'Invalid signature' });
    await expect(csrfStatus(ISSUED_CSRF, 'csrf')).resolves.toBe(403);
  });

  it('jwt() applies it to a single secret and to a kid map', async () => {
    const status = async (token: string, secret: string | Record<string, string>): Promise<number> => {
      const { app } = harness(jwt({ secret, keyContext: 'access' }));
      return (await app.fetch(request('/', { headers: { authorization: `Bearer ${token}` } }))).status;
    };
    const token = await signJwt(PAYLOAD, SECRET, { keyContext: 'access', header: { kid: 'a' } });
    await expect(status(token, SECRET)).resolves.toBe(200);
    await expect(status(token, { a: SECRET })).resolves.toBe(200);
    await expect(status(await signJwt(PAYLOAD, SECRET, { keyContext: 'refresh' }), SECRET)).resolves.toBe(401);
    await expect(status(ISSUED.HS256, SECRET)).resolves.toBe(401);
  });

  it('csrf() accepts its own tokens and refuses those of another context', async () => {
    const token = await issueCsrf('csrf');
    await expect(csrfStatus(token, 'csrf')).resolves.toBe(200);
    await expect(csrfStatus(token, 'other')).resolves.toBe(403);
    await expect(csrfStatus(token)).resolves.toBe(403);
  });

  it('one secret in jwt and csrf: a signature of one is not valid for the other', async () => {
    // A CSRF message is `<nonce>.<session>`: signed as if it were the JWT input, with the key of each side.
    const nonce = base64UrlEncode(new Uint8Array(32).fill(7));
    const forged = async (context: string) => `${nonce}.${await mac(await deriveHmacKey(SECRET, context), `${nonce}.`)}`;
    await expect(csrfStatus(await forged('csrf'), 'csrf')).resolves.toBe(200);
    await expect(csrfStatus(await forged('jwt'), 'csrf')).resolves.toBe(403);

    const [head = '', body = ''] = ISSUED.HS256.split('.');
    const signedBy = async (context: string) => `${head}.${body}.${await mac(await deriveHmacKey(SECRET, context), `${head}.${body}`)}`;
    await expect(verifyJwt(await signedBy('jwt'), SECRET, { keyContext: 'jwt' })).resolves.toMatchObject({ valid: true });
    await expect(verifyJwt(await signedBy('csrf'), SECRET, { keyContext: 'jwt' })).resolves.toMatchObject({ valid: false });
  });

  it('refuses an empty context when configured, so an unset variable does not turn it off', async () => {
    expect(() => jwt({ secret: SECRET, keyContext: '' })).toThrow(/jwt: keyContext must be a non-empty string/);
    expect(() => csrf({ secret: SECRET, keyContext: '' })).toThrow(/csrf: keyContext must be a non-empty string/);
    await expect(signJwt(PAYLOAD, SECRET, { keyContext: '' })).rejects.toThrow(/signJwt: keyContext/);
    await expect(verifyJwt(ISSUED.HS256, SECRET, { keyContext: '' })).rejects.toThrow(/verifyJwt: keyContext/);
  });

  it('the signature keeps the size of the algorithm', async () => {
    const [, , signature = ''] = (await signJwt(PAYLOAD, SECRET, { algorithm: 'HS512', keyContext: 'access' })).split('.');
    expect(base64UrlDecode(signature).length).toBe(64);
  });
});
