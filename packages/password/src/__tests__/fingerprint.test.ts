import { createHmac, hkdfSync } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { hashPassword, passwordFingerprint, shortHash } from '../index.js';

const FAST = { memoryCost: 1024, timeCost: 1, parallelism: 1 } as const;
const PHC = '$argon2id$v=19$m=65536,t=2,p=1$c29tZXNhbHQ$CTFhFdXPJO1aFaMaO6Mm5c8y7cJHAph8ArZWb2GRPPc';
const SECRET = 'tupik-test-secret-with-32-bytes!!';
const IP = '203.0.113.7';

describe('passwordFingerprint', () => {
  it('is the base64url SHA-256 of the PHC string', async () => {
    await expect(passwordFingerprint(PHC)).resolves.toBe('U8B85cUmAZU8qgxQwrhBta46hFvMbx8XSF2H_sjwuKo');
  });

  it('is stable for one stored hash and changes with every new hash, even of the same password', async () => {
    const before = await hashPassword('correct horse', FAST);
    const same = await hashPassword('correct horse', FAST);
    const changed = await hashPassword('battery staple', FAST);
    const fingerprint = await passwordFingerprint(before);
    await expect(passwordFingerprint(before)).resolves.toBe(fingerprint);
    await expect(passwordFingerprint(same)).resolves.not.toBe(fingerprint);
    await expect(passwordFingerprint(changed)).resolves.not.toBe(fingerprint);
  });

  it('covers the costs, not only the tag', async () => {
    await expect(passwordFingerprint(PHC.replace('t=2', 't=3'))).resolves.not.toBe(await passwordFingerprint(PHC));
  });

  it.each(['', 'plain', '$2b$12$abcdefghijklmnopqrstuv', PHC.slice(0, -1) + '!', undefined, null])('throws TypeError for %j', async (value) => {
    // @ts-expect-error undefined and null stand for a missing column in JavaScript
    await expect(passwordFingerprint(value)).rejects.toThrow(TypeError);
  });
});

describe('shortHash', () => {
  it('cuts SHA-256 to 12 bytes by default', async () => {
    await expect(shortHash(IP)).resolves.toBe('_sUlZaoM8Y9X189b');
  });

  it('cuts HMAC-SHA-256 with a secret', async () => {
    await expect(shortHash(IP, { secret: SECRET })).resolves.toBe('WRlNlZtoxcmNzQHq');
    await expect(shortHash(IP, { secret: SECRET + '2' })).resolves.not.toBe('WRlNlZtoxcmNzQHq');
  });

  it.each([
    [8, 11],
    [32, 43],
  ])('%i bytes give the first %i characters of the whole digest', async (bytes, length) => {
    const whole = 'WRlNlZtoxcmNzQHqUowr6urRlqKzSc_0PjgZr7J82Jw';
    const hash = await shortHash(IP, { secret: SECRET, bytes });
    expect(hash).toHaveLength(length);
    // The last character of a cut hash holds fewer bits, so it may differ.
    expect(whole.startsWith(hash.slice(0, -1))).toBe(true);
  });

  it.each([
    ['the raw secret, as jwt without keyContext uses it', undefined],
    ['the key of the same label in keyContext', 'tupik:hmac-key:v1:tupik:password:short-hash:v1'],
  ])('is not the HMAC of the value with %s', async (_name, info) => {
    const input = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJhZG1pbiJ9';
    const key = info === undefined ? SECRET : new Uint8Array(hkdfSync('sha256', SECRET, '', info, 32));
    const signature = createHmac('sha256', key).update(input).digest('base64url');
    await expect(shortHash(input, { secret: SECRET, bytes: 32 })).resolves.not.toBe(signature);
  });

  it('is deterministic, hashes the value as given and takes any text', async () => {
    await expect(shortHash('João@example.com')).resolves.toBe(await shortHash('João@example.com'));
    await expect(shortHash('joão@example.com')).resolves.not.toBe(await shortHash('João@example.com'));
    await expect(shortHash('')).resolves.toHaveLength(16);
  });

  it.each([0, 7, 33, 12.5, Number.NaN, Number.POSITIVE_INFINITY])('throws RangeError for bytes: %s', async (bytes) => {
    await expect(shortHash(IP, { bytes })).rejects.toThrow(RangeError);
  });

  it.each(['', 'short', 'x'.repeat(31)])('throws TypeError for the secret %j instead of hashing without one', async (secret) => {
    await expect(shortHash(IP, { secret })).rejects.toThrow(/at least 32 bytes/);
  });

  it('throws TypeError for a secret that is present and undefined, as from a missing environment variable', async () => {
    const env: { RATE_LIMIT_SECRET?: string } = {};
    // @ts-expect-error exactOptionalPropertyTypes refuses it; JavaScript and looser configurations do not
    const hash = shortHash(IP, { secret: env.RATE_LIMIT_SECRET });
    await expect(hash).rejects.toThrow(TypeError);
    await expect(hash).rejects.toThrow(/secret must be a string of at least 32 bytes/);
    await expect(shortHash(IP, { bytes: 12 })).resolves.toBe('_sUlZaoM8Y9X189b');
  });

  it('throws TypeError for a value or secret that is not a string', async () => {
    // @ts-expect-error an unknown client IP, in JavaScript: every such client would share one key
    await expect(shortHash(undefined)).rejects.toThrow(TypeError);
    // @ts-expect-error a secret that is not text
    await expect(shortHash(IP, { secret: 12345 })).rejects.toThrow(TypeError);
    // @ts-expect-error a secret read as null
    await expect(shortHash(IP, { secret: null })).rejects.toThrow(TypeError);
  });
});
