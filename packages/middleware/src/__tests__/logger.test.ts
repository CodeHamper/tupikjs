import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp, createModule } from '@tupik/core';
import { clientIp } from '../client-ip.js';
import { logger } from '../logger.js';
import { harness, request } from './helpers.js';

function capture(): { lines: string[]; sink: (line: string) => void } {
  const lines: string[] = [];
  return { lines, sink: (line) => lines.push(line) };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('logger', () => {
  it('emits one JSON line per request after the handler, without changing the response', async () => {
    const { lines, sink } = capture();
    const { app, calls } = harness(logger({ sink }), () => {
      expect(lines).toHaveLength(0);
      return { ok: true };
    });

    const response = await app.fetch(request('/?q=1', { headers: { 'user-agent': 'vitest-agent' } }));
    expect(calls()).toBe(1);
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ ok: true });

    expect(lines).toHaveLength(1);
    const entry = JSON.parse(lines[0] ?? '') as Record<string, unknown>;
    expect(entry).toMatchObject({ level: 'info', method: 'GET', path: '/', status: 200, ua: 'vitest-agent' });
    expect(typeof entry['durationMs']).toBe('number');
    expect(entry['durationMs']).toBeGreaterThanOrEqual(0);
    expect(entry).not.toHaveProperty('headers');
  });

  it('omits ua when absent and records the handler status', async () => {
    const { lines, sink } = capture();
    const { app } = harness(logger({ sink }), (ctx) => ctx.status(201).json({ created: true }));
    await app.fetch(request('/', { method: 'POST' }));

    const entry = JSON.parse(lines[0] ?? '') as Record<string, unknown>;
    expect(entry).toMatchObject({ method: 'POST', status: 201 });
    expect(entry).not.toHaveProperty('ua');
  });

  it('includes request headers with credentials redacted when includeHeaders is true', async () => {
    const { lines, sink } = capture();
    const { app } = harness(logger({ sink, includeHeaders: true }));
    await app.fetch(request('/', { headers: { authorization: 'Bearer secret', 'x-trace': 't1', cookie: 'sid=1' } }));

    const entry = JSON.parse(lines[0] ?? '') as { headers: Record<string, string> };
    expect(entry.headers['x-trace']).toBe('t1');
    expect(entry.headers['authorization']).toBe('[redacted]');
    expect(entry.headers['cookie']).toBe('[redacted]');
  });

  it('defaults to console.log', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const { app } = harness(logger());
    await app.fetch(request('/'));
    expect(log).toHaveBeenCalledTimes(1);
    expect(JSON.parse(String(log.mock.calls[0]?.[0]))).toMatchObject({ level: 'info', path: '/' });
  });

  it('logs an error line and rethrows when the handler throws', async () => {
    const { lines, sink } = capture();
    const { app } = harness(logger({ sink }), () => {
      throw new Error('boom');
    });

    const response = await app.fetch(request('/'));
    expect(response.status).toBe(500);
    expect(lines).toHaveLength(1);
    expect(JSON.parse(lines[0] ?? '')).toMatchObject({ level: 'error', status: 500, error: 'boom' });
  });

  it('never throws when the sink throws', async () => {
    const { app } = harness(
      logger({
        sink: () => {
          throw new Error('sink down');
        },
      }),
    );
    const response = await app.fetch(request('/'));
    expect(response.status).toBe(200);
  });

  it('records 204 when the pipeline produces no response', async () => {
    const { lines, sink } = capture();
    const { app } = harness(logger({ sink }), () => undefined);
    const response = await app.fetch(request('/'));
    expect(response.status).toBe(204);
    expect(JSON.parse(lines[0] ?? '')).toMatchObject({ status: 204 });
  });
});

describe('logger — sensitive data', () => {
  const SENSITIVE = {
    authorization: 'Bearer leak',
    'proxy-authorization': 'leak',
    cookie: 'sid=leak',
    'x-csrf-token': 'leak',
    'x-api-key': 'leak',
    'x-auth-token': 'leak',
    'x-custom-secret': 'leak',
  };

  it('redacts the default credential headers plus extra keys and masks IP headers', async () => {
    const { lines, sink } = capture();
    const { app } = harness(logger({ sink, includeHeaders: true, redact: ['X-Custom-Secret'] }));
    await app.fetch(
      request('/', {
        headers: { ...SENSITIVE, 'cf-connecting-ip': '203.0.113.9', 'x-forwarded-for': '198.51.100.7, 10.0.0.1', 'x-real-ip': '2001:db8:1:2::9', accept: 'json' },
      }),
    );
    const entry = JSON.parse(lines[0] ?? '') as { headers: Record<string, string> };
    expect(lines[0]).not.toContain('leak');
    expect(entry.headers['accept']).toBe('json');
    expect(entry.headers['cf-connecting-ip']).toBe('203.0.113.0');
    expect(entry.headers['x-forwarded-for']).toBe('198.51.100.0, 10.0.0.0');
    expect(entry.headers['x-real-ip']).toBe('2001:db8:1::');
  });

  it('keeps IPs with maskIp: false', async () => {
    const { lines, sink } = capture();
    const { app } = harness(logger({ sink, includeHeaders: true, maskIp: false }));
    await app.fetch(request('/', { headers: { 'cf-connecting-ip': '203.0.113.9' } }));
    expect(JSON.parse(lines[0] ?? '')).toMatchObject({ headers: { 'cf-connecting-ip': '203.0.113.9' } });
  });

  it("errorDetail controls what of a thrown error is logged (no stack unless 'stack')", async () => {
    const thrower = (): never => {
      throw new TypeError('user 123 has cpf 000');
    };
    const entries: Array<Record<string, unknown>> = [];
    for (const errorDetail of ['name', undefined, 'stack'] as const) {
      const { lines, sink } = capture();
      const { app } = harness(logger(errorDetail === undefined ? { sink } : { sink, errorDetail }), thrower);
      await app.fetch(request('/'));
      entries.push(JSON.parse(lines[0] ?? '') as Record<string, unknown>);
    }
    const [name, message, stack] = entries;
    expect(name).toMatchObject({ error: 'TypeError' });
    expect(JSON.stringify(name)).not.toContain('cpf');
    expect(message).toMatchObject({ error: 'user 123 has cpf 000' });
    expect(message).not.toHaveProperty('stack');
    expect(typeof stack?.['stack']).toBe('string');
  });

  it("logs a non-Error throw as 'non-error' under errorDetail 'name'", async () => {
    const { lines, sink } = capture();
    const { app } = harness(logger({ sink, errorDetail: 'name' }), () => {
      throw 'secret string';
    });
    await app.fetch(request('/'));
    expect(JSON.parse(lines[0] ?? '')).toMatchObject({ error: 'non-error' });
  });

  it('logs the masked IP resolved by clientIp()', async () => {
    const { lines, sink } = capture();
    const app = createApp();
    app.use(logger({ sink })).use(clientIp({ trust: 'cloudflare' }));
    app.register(createModule('', { access: 'public' }).get('/', { handler: () => ({}) }));
    await app.fetch(request('/', { headers: { 'cf-connecting-ip': '203.0.113.42' } }));
    expect(JSON.parse(lines[0] ?? '')).toMatchObject({ ip: '203.0.113.0' });
  });
});
