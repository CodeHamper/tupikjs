import { describe, expect, it } from 'vitest';
import { timeout } from '../index.js';
import { base64UrlDecode, base64UrlEncode, signJwt, verifyJwt } from '../jwt.js';
import { fromBase64 } from '../crypto.js';
import { harness, request } from './helpers.js';

describe('timeout', () => {
  it('cancels the body of an answer that arrives after the deadline', async () => {
    let cancelled = 0;
    const { app } = harness(timeout({ ms: 10 }), async () => {
      await new Promise((resolve) => setTimeout(resolve, 40));
      return new Response(new ReadableStream({ cancel: () => void (cancelled += 1) }));
    });
    expect((await app.fetch(request('/'))).status).toBe(503);
    await new Promise((resolve) => setTimeout(resolve, 80));
    expect(cancelled).toBe(1);
  });
});

describe('base64 spellings of a signature', () => {
  it('accepts only the one spelling the encoder produces for base64url', () => {
    expect(base64UrlDecode('AA')).toEqual(new Uint8Array([0]));
    // `AB` has the same byte as `AA`, with a non-zero unused bit: another spelling of one signature.
    expect(() => base64UrlDecode('AB')).toThrow(TypeError);
    expect(base64UrlEncode(base64UrlDecode('AA'))).toBe('AA');
  });

  it('accepts only the canonical standard base64 spelling', () => {
    expect(fromBase64('AA==')).toEqual(new Uint8Array([0]));
    expect(fromBase64('AB==')).toBeUndefined();
  });

  it('refuses a JWT whose signature has another spelling of the same bytes', async () => {
    const secret = 'a-secret-of-sufficient-length-0123456789';
    const token = await signJwt({ sub: 'a', exp: Math.floor(Date.now() / 1000) + 600 }, secret);
    const [head, body, signature] = token.split('.') as [string, string, string];
    expect((await verifyJwt(token, secret)).valid).toBe(true);
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
    const accepted: string[] = [];
    for (const last of alphabet) {
      const result = await verifyJwt([head, body, signature.slice(0, -1) + last].join('.'), secret);
      if (result.valid) accepted.push(last);
    }
    expect(accepted).toEqual([signature.slice(-1)]);
  });
});
