import { describe, expect, it } from 'vitest';
import { findings, route } from './helpers.js';

const RULE = 'tupik/no-weak-crypto';

describe('tupik/no-weak-crypto', () => {
  const positives: ReadonlyArray<readonly [string, string, RegExp]> = [
    ['an MD5 digest', `import { createHash } from 'node:crypto';\nexport const sign = (data: string) => createHash('md5').update(data).digest('hex');`, /md5/],
    ['a SHA-1 digest', `import crypto from 'node:crypto';\nexport const sum = (data: string) => crypto.createHash('sha1').update(data).digest('hex');`, /sha1/],
    ['a WebCrypto SHA-1 digest', `export const sum = (data: Uint8Array) => crypto.subtle.digest('SHA-1', data);`, /SHA-1/],
    ['HMAC with MD5', `export const mac = (key: string, data: string) => createHmac('md5', key).update(data).digest();`, /HMAC/],
    ['a cipher in ECB mode', `export const enc = (key: Buffer) => createCipheriv('aes-128-ecb', key, null);`, /ECB/],
    ['DES', `export const enc = (key: Buffer, iv: Buffer) => createCipheriv('des-ede3-cbc', key, iv);`, /broken cipher/],
    ['the cipher call without an IV', `export const enc = (password: string) => crypto.createCipher('aes-256-cbc', password);`, /no IV/],
    ['a literal IV', `export const enc = (key: Buffer) => createCipheriv('aes-256-gcm', key, Buffer.from('000102030405060708090a0b', 'hex'));`, /Fixed IV/],
    ['a zero-filled IV in a const', `const IV = Buffer.alloc(16);\nexport const enc = (key: Buffer) => createCipheriv('aes-256-cbc', key, IV);`, /Fixed IV/],
    ['a fixed WebCrypto IV', `export const enc = (key: CryptoKey, data: Uint8Array) => crypto.subtle.encrypt({ name: 'AES-GCM', iv: new Uint8Array(12) }, key, data);`, /Fixed IV/],
    ['the none algorithm', `export const auth = jwt({ secret, algorithms: ['HS256', 'none'] });`, /no signature/],
  ];

  it.each(positives)('flags %s', (_name, source, what) => {
    const result = findings(RULE, source);
    expect(result).toHaveLength(1);
    expect(result[0]?.message).toMatch(what);
  });

  const negatives: ReadonlyArray<readonly [string, string]> = [
    ['SHA-256', `import { createHash } from 'node:crypto';\nexport const sum = (data: string) => createHash('sha256').update(data).digest('hex');`],
    ['a WebCrypto SHA-256 digest', `export const sum = (data: Uint8Array) => crypto.subtle.digest('SHA-256', data);`],
    ['HMAC-SHA1 of a legacy protocol', `export const mac = (key: string, data: string) => createHmac('sha1', key).update(data).digest();`],
    ['a random IV', `export const enc = (key: Buffer) => { const iv = randomBytes(12); return createCipheriv('aes-256-gcm', key, iv); };`],
    ['a random WebCrypto IV', `export const enc = (key: CryptoKey, data: Uint8Array) => { const iv = crypto.getRandomValues(new Uint8Array(12)); return crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, data); };`],
    ['an IV read back for decryption', `export const dec = (key: Buffer, iv: Buffer) => createDecipheriv('aes-256-gcm', key, iv);`],
    ['an algorithm chosen at runtime', `export const sum = (alg: string, data: string) => createHash(alg).update(data).digest('hex');`],
    ['a list of signing algorithms', `export const auth = jwt({ secret, algorithms: ['HS256', 'ES256'] });`],
    ['encrypt of another library', `export const enc = (data: string) => vault.encrypt({ name: 'orders', value: data });`],
  ];

  it.each(negatives)('does not flag %s', (_name, source) => {
    expect(findings(RULE, source)).toHaveLength(0);
  });

  it('recognizes the ways to write fixed bytes', () => {
    const fixed = [
      "createCipheriv('aes-256-gcm', key, new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]));",
      "createCipheriv('aes-256-gcm', key, new TextEncoder().encode('fixed-nonce-12'));",
      "createCipheriv('aes-256-gcm', key, 'fixed-nonce-12');",
      "createCipheriv('aes-256-gcm', key, Uint8Array.from([1, 2, 3]));",
      "const NONCE = new Uint8Array(); createCipheriv('aes-256-gcm', key, NONCE);",
      "crypto.subtle.encrypt({ name: 'AES-CTR', counter: new Uint8Array(16), length: 64 }, key, data);",
      "crypto.subtle.digest({ name: 'SHA-1' }, data);",
      "sign(payload, { alg: 'none' });",
    ];
    for (const source of fixed) expect(findings(RULE, source), source).toHaveLength(1);
    const fine = [
      "createCipheriv('aes-256-gcm', key, new Uint8Array(buffer));",
      "createCipheriv('aes-256-gcm', key, [a, b]);",
      "createCipheriv('aes-256-gcm', key, derive(seed));",
      "createCipheriv('aes-256-gcm', key);",
      "const a = b; const b = a; createCipheriv('aes-256-gcm', key, a);",
      "crypto.subtle.encrypt(params, key, data); crypto.subtle.encrypt({ name: 'RSA-OAEP' }, key, data); crypto.subtle.encrypt({ name: 'AES-GCM' }, key, data);",
      "crypto.subtle.digest(algorithm, data); hash.digest('hex');",
      "export const kind = { algorithm: 'sha256', algorithms };",
    ];
    for (const source of fine) expect(findings(RULE, source), source).toHaveLength(0);
  });
});
