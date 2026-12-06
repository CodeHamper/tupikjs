import { describe, expect, it } from 'vitest';
import { HttpError } from '@tupik/core';
import { cors } from '../cors.js';
import { compress } from '../compress.js';
import { logger } from '../logger.js';
import { mergeVary } from '../headers.js';
import { jwt, signJwt, verifyJwt } from '../jwt.js';
import { MemoryStore, rateLimit } from '../rate-limit.js';
import { idempotency } from '../idempotency.js';
import { webhookSignature } from '../webhook-signature.js';
import { MemoryTtlStore } from '../ttl-store.js';
import { harness, request } from './helpers.js';

const SECRET = 'x'.repeat(32);

describe('numeric options are checked when the middleware is created', () => {
  it.each([
    ['rateLimit windowMs Infinity', () => rateLimit({ windowMs: Number.POSITIVE_INFINITY, limit: 1, trust: 'cloudflare' })],
    ['rateLimit limit NaN', () => rateLimit({ windowMs: 1_000, limit: Number.NaN, trust: 'cloudflare' })],
    ['MemoryStore sweepIntervalMs NaN', () => new MemoryStore({ sweepIntervalMs: Number.NaN })],
    ['cors maxAge NaN', () => cors({ origin: 'https://a.example', maxAge: Number.NaN })],
    ['cors maxAge -1', () => cors({ origin: 'https://a.example', maxAge: -1 })],
    ['compress threshold NaN', () => compress({ threshold: Number.NaN })],
    ['jwt clockToleranceSec NaN', () => jwt({ secret: SECRET, clockToleranceSec: Number.NaN })],
    ['jwt clockToleranceSec Infinity', () => jwt({ secret: SECRET, clockToleranceSec: Number.POSITIVE_INFINITY })],
    ['jwt clockToleranceSec -1', () => jwt({ secret: SECRET, clockToleranceSec: -1 })],
    ['idempotency ttlMs NaN', () => idempotency({ store: new MemoryTtlStore(), ttlMs: Number.NaN })],
    ['idempotency maxBytes NaN', () => idempotency({ store: new MemoryTtlStore(), maxBytes: Number.NaN })],
    ['webhookSignature toleranceSec NaN', () => webhookSignature({ header: 'x-sig', secret: SECRET, toleranceSec: Number.NaN } as never)],
    ['webhookSignature maxBytes NaN', () => webhookSignature({ header: 'x-sig', secret: SECRET, maxBytes: Number.NaN } as never)],
  ])('refuses %s', (_name, create) => {
    expect(create).toThrow(/finite|must be|requires|RangeError|TypeError/);
  });

  it('refuses a non-finite clock for verifyJwt (the time checks would switch off)', async () => {
    const token = await signJwt({ sub: 'a', exp: 10 }, SECRET);
    await expect(verifyJwt(token, SECRET, { now: Number.NaN })).rejects.toThrow(/now must be a finite epoch/);
    await expect(verifyJwt(token, SECRET, { clockToleranceSec: Number.POSITIVE_INFINITY })).rejects.toThrow(/clockToleranceSec/);
  });

  it('still accepts the finite defaults and zero', () => {
    expect(() => cors({ origin: 'https://a.example', maxAge: 0 })).not.toThrow();
    expect(() => compress({ threshold: 0 })).not.toThrow();
    expect(() => jwt({ secret: SECRET, clockToleranceSec: 0 })).not.toThrow();
  });
});

describe('Vary: *', () => {
  it('absorbs the other names, in either order', () => {
    expect(mergeVary('Accept-Encoding', ['*'])).toBe('*');
    expect(mergeVary('*', ['Origin'])).toBe('*');
    expect(mergeVary('Accept, *', ['Origin'])).toBe('*');
    expect(mergeVary('Accept', ['Origin'])).toBe('Accept, Origin');
  });
});

describe('logger status', () => {
  it('logs the status of an HttpError, not 500', async () => {
    const lines: string[] = [];
    const { app } = harness(logger({ sink: (line) => lines.push(line) }), () => {
      throw new HttpError('missing', { status: 404, code: 'NOT_FOUND' });
    });
    await app.fetch(request('/'));
    expect(JSON.parse(lines[0] ?? '')).toMatchObject({ status: 404, level: 'error' });
  });

  it('still logs 500 for any other thrown error', async () => {
    const lines: string[] = [];
    const { app } = harness(logger({ sink: (line) => lines.push(line) }), () => {
      throw new Error('boom');
    });
    await app.fetch(request('/'));
    expect(JSON.parse(lines[0] ?? '')).toMatchObject({ status: 500 });
  });
});

describe('rateLimit without a safe key', () => {
  it('keeps the default fail-open (no key continues) and the reject policy answers 400', async () => {
    const open = harness(rateLimit({ windowMs: 60_000, limit: 1, trust: 'proxy', trustedHops: 1 }));
    expect((await open.app.fetch(request('/'))).status).toBe(200);
    const rejecting = harness(rateLimit({ windowMs: 60_000, limit: 1, trust: 'proxy', trustedHops: 1, onMissingKey: 'reject' }));
    expect((await rejecting.app.fetch(request('/'))).status).toBe(400);
  });
});
