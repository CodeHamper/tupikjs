import { describe, expect, it } from 'vitest';
import { requestId } from '../request-id.js';
import { harness, request } from './helpers.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

describe('requestId', () => {
  it('generates an id, echoes it and stores it for the handler', async () => {
    let stored: unknown;
    const { app, calls } = harness(requestId(), (ctx) => {
      stored = ctx.rawStore.get('requestId');
      return { ok: true };
    });

    const first = await app.fetch(request('/'));
    const id = first.headers.get('x-request-id');
    expect(calls()).toBe(1);
    expect(id).toMatch(UUID);
    expect(stored).toBe(id);

    const second = await app.fetch(request('/'));
    expect(second.headers.get('x-request-id')).not.toBe(id);
  });

  it('ignores an untrusted incoming header by default', async () => {
    const { app } = harness(requestId());
    const response = await app.fetch(request('/', { headers: { 'x-request-id': 'attacker' } }));
    const id = response.headers.get('x-request-id');
    expect(id).not.toBe('attacker');
    expect(id).toMatch(UUID);
  });

  it('accepts a trusted safe incoming header verbatim', async () => {
    const { app } = harness(requestId({ trustIncoming: true }));
    const response = await app.fetch(request('/', { headers: { 'x-request-id': 'req-ABC_123.~' } }));
    expect(response.headers.get('x-request-id')).toBe('req-ABC_123.~');
  });

  it('rejects oversized or unsafe trusted values and generates a new one', async () => {
    const { app } = harness(requestId({ trustIncoming: true, generator: () => 'generated' }));
    const oversized = await app.fetch(request('/', { headers: { 'x-request-id': 'a'.repeat(129) } }));
    const unsafe = await app.fetch(request('/', { headers: { 'x-request-id': 'bad value' } }));
    expect(oversized.headers.get('x-request-id')).toBe('generated');
    expect(unsafe.headers.get('x-request-id')).toBe('generated');
  });

  it('rejects an invalid generated value and falls back to a UUID', async () => {
    for (const bad of ['', 'bad value', 'a\r\nb']) {
      let stored: unknown;
      const { app } = harness(requestId({ generator: () => bad }), (ctx) => {
        stored = ctx.rawStore.get('requestId');
        return { ok: true };
      });

      const response = await app.fetch(request('/'));
      const id = response.headers.get('x-request-id');
      expect(id).toMatch(UUID);
      expect(id).not.toBe(bad);
      expect(stored).toBe(id);
    }
  });

  it('uses a custom header, generator and can keep the id out of the response', async () => {
    const visible = harness(requestId({ header: 'x-trace-id', generator: () => 'fixed-id' }));
    const shown = await visible.app.fetch(request('/'));
    expect(shown.headers.get('x-trace-id')).toBe('fixed-id');
    expect(shown.headers.has('x-request-id')).toBe(false);

    const hidden = harness(
      requestId({ header: 'x-trace-id', generator: () => 'fixed-id', expose: false }),
      (ctx) => ({ id: ctx.rawStore.get('requestId') }),
    );
    const response = await hidden.app.fetch(request('/'));
    expect(response.headers.has('x-trace-id')).toBe(false);
    await expect(response.json()).resolves.toEqual({ id: 'fixed-id' });
  });

  it('applies the header to a raw Response returned by the handler', async () => {
    const { app } = harness(requestId({ generator: () => 'raw-id' }), () => new Response('ok'));
    const response = await app.fetch(request('/'));
    expect(response.headers.get('x-request-id')).toBe('raw-id');
    await expect(response.text()).resolves.toBe('ok');
  });

  it('copies an immutable Response instead of mutating it', async () => {
    const { app } = harness(requestId({ generator: () => 'redirect-id' }), () => Response.redirect('https://example.com'));
    const response = await app.fetch(request('/'));
    expect(response.status).toBe(302);
    expect(response.headers.get('x-request-id')).toBe('redirect-id');
    expect(response.headers.get('location')).toBe('https://example.com/');
  });

  it('returns a status-0 network error response untouched', async () => {
    const { app } = harness(requestId({ generator: () => 'error-id' }), () => Response.error());
    const response = await app.fetch(request('/'));
    expect(response.status).toBe(0);
    expect(response.type).toBe('error');
    expect(response.headers.has('x-request-id')).toBe(false);

    const hidden = harness(requestId({ expose: false }), () => Response.error());
    const hiddenResponse = await hidden.app.fetch(request('/'));
    expect(hiddenResponse.status).toBe(0);
  });

  it('validates the header and generator at construction', () => {
    expect(() => requestId({ header: '' })).toThrow(TypeError);
    expect(() => requestId({ header: 'bad header' })).toThrow(TypeError);
    // @ts-expect-error generator must be a function at runtime.
    expect(() => requestId({ generator: 'nope' })).toThrow(TypeError);
  });
});
