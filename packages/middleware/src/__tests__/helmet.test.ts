import { describe, expect, it } from 'vitest';
import { helmet } from '../helmet.js';
import { harness, request } from './helpers.js';

const DEFAULTS: Record<string, string> = {
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'no-referrer',
  'cross-origin-opener-policy': 'same-origin',
  'cross-origin-resource-policy': 'same-origin',
  'permissions-policy': 'camera=(), microphone=(), geolocation=()',
  'content-security-policy': "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
};

describe('helmet', () => {
  it('sets the default security headers and calls the handler', async () => {
    const { app, calls } = harness(helmet());
    const response = await app.fetch(request('/'));

    expect(calls()).toBe(1);
    expect(response.status).toBe(200);
    for (const [name, value] of Object.entries(DEFAULTS)) {
      expect(response.headers.get(name)).toBe(value);
    }
    expect(response.headers.has('strict-transport-security')).toBe(false);
    await expect(response.json()).resolves.toEqual({ ok: true });
  });

  it('enables HSTS with defaults or explicit options', async () => {
    const on = await harness(helmet({ hsts: true })).app.fetch(request('/'));
    expect(on.headers.get('strict-transport-security')).toBe('max-age=15552000; includeSubDomains');

    const custom = await harness(
      helmet({ hsts: { maxAge: 63072000, includeSubDomains: false, preload: true } }),
    ).app.fetch(request('/'));
    expect(custom.headers.get('strict-transport-security')).toBe('max-age=63072000; preload');

    const off = await harness(helmet({ hsts: false })).app.fetch(request('/'));
    expect(off.headers.has('strict-transport-security')).toBe(false);
  });

  it('allows a custom referrer policy and disabling CSP', async () => {
    const response = await harness(helmet({ referrerPolicy: 'strict-origin', contentSecurityPolicy: false })).app.fetch(
      request('/'),
    );
    expect(response.headers.get('referrer-policy')).toBe('strict-origin');
    expect(response.headers.has('content-security-policy')).toBe(false);
  });

  it('preserves headers already set by the app, except an explicit CSP', async () => {
    const { app } = harness(helmet(), (ctx) =>
      ctx.header('x-frame-options', 'SAMEORIGIN').header('content-security-policy', "default-src 'self'").text('page'),
    );
    const response = await app.fetch(request('/'));
    expect(response.headers.get('x-frame-options')).toBe('SAMEORIGIN');
    expect(response.headers.get('content-security-policy')).toBe("default-src 'self'");

    const explicit = harness(helmet({ contentSecurityPolicy: "default-src 'none'; img-src 'self'" }), () =>
      new Response('raw', { headers: { 'content-security-policy': "default-src *", 'referrer-policy': 'origin' } }),
    );
    const raw = await explicit.app.fetch(request('/'));
    expect(raw.headers.get('content-security-policy')).toBe("default-src 'none'; img-src 'self'");
    expect(raw.headers.get('referrer-policy')).toBe('origin');
    expect(raw.headers.get('x-content-type-options')).toBe('nosniff');
  });

  it('applies headers to a 204 when the handler returns nothing', async () => {
    const response = await harness(helmet(), () => undefined).app.fetch(request('/'));
    expect(response.status).toBe(204);
    expect(response.headers.get('x-frame-options')).toBe('DENY');
  });

  it('applies the security headers to error responses too', async () => {
    const { app } = harness(helmet({ hsts: true }), () => {
      throw new Error('boom');
    });
    const response = await app.fetch(request('/'));
    expect(response.status).toBe(500);
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    expect(response.headers.get('content-security-policy')).toBe(DEFAULTS['content-security-policy']);
    expect(response.headers.get('strict-transport-security')).toBe('max-age=15552000; includeSubDomains');
  });

  it('passes a network-error response (status 0) through without a 500', async () => {
    const { app } = harness(helmet(), () => Response.error());
    const response = await app.fetch(request('/'));
    expect(response.type).toBe('error');
  });

  it('rejects an hsts.maxAge that is not a finite number of seconds at creation', () => {
    expect(() => helmet({ hsts: { maxAge: -1 } })).toThrow(RangeError);
    expect(() => helmet({ hsts: { maxAge: Number.NaN } })).toThrow(/hsts\.maxAge/);
    expect(() => helmet({ hsts: { maxAge: Number.POSITIVE_INFINITY } })).toThrow(RangeError);
    expect(() => helmet({ hsts: { maxAge: 0 } })).not.toThrow();
  });
});
