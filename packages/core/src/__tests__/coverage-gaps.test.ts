import { describe, expect, it } from 'vitest';
import { createContext } from '../context.js';
import { HttpError, isHttpError } from '../errors.js';
import { Lifecycle } from '../lifecycle.js';

describe('coverage gaps — HttpError', () => {
  it('builds a NOT_FOUND error with default and custom messages', async () => {
    const defaults = HttpError.notFound();
    expect(defaults.status).toBe(404);
    expect(defaults.code).toBe('NOT_FOUND');
    expect(defaults.message).toBe('Route not found');

    const custom = HttpError.notFound('Missing user');
    expect(custom.message).toBe('Missing user');
    await expect(custom.toResponse().json()).resolves.toEqual({
      code: 'NOT_FOUND',
      message: 'Missing user',
    });
  });

  it('recognizes HttpError instances only', () => {
    expect(isHttpError(new HttpError('boom'))).toBe(true);
    expect(isHttpError(new Error('boom'))).toBe(false);
    expect(isHttpError(null)).toBe(false);
  });
});

describe('coverage gaps — Lifecycle.merge', () => {
  it('merges every hook registry and returns the same lifecycle', async () => {
    const first = new Lifecycle<Record<string, unknown>>();
    const second = new Lifecycle<Record<string, unknown>>();
    const events: string[] = [];

    first.onStartup(() => { events.push('first:start'); });
    second.onStartup(() => { events.push('second:start'); });
    first.onShutdown(() => { events.push('first:stop'); });
    second.onShutdown(() => { events.push('second:stop'); });
    first.onRequest(() => { events.push('first:request'); });
    second.onRequest(() => { events.push('second:request'); });
    first.preHandler(() => { events.push('first:pre'); });
    second.preHandler(() => { events.push('second:pre'); });
    first.onSend((_ctx, response) => { events.push('first:send'); return response; });
    second.onSend((_ctx, response) => { events.push('second:send'); return response; });
    first.onError(() => { events.push('first:error'); return new Response('first', { status: 418 }); });
    second.onError(() => { events.push('second:error'); return new Response('second', { status: 419 }); });

    expect(first.merge(second)).toBe(first);

    const deps: Record<string, unknown> = {};
    await first.runStartup(deps);
    expect(events).toEqual(['first:start', 'second:start']);

    const ctx = createContext({ req: new Request('http://localhost/'), deps });
    await first.runRequest(ctx);
    await first.runPreHandler(ctx);
    const sent = await first.runSend(ctx, new Response('ok'));
    expect(events).toContain('first:send');
    expect(events).toContain('second:send');

    const handled = await first.runError(new Error('boom'), ctx);
    expect(handled?.status).toBe(418);
    expect(events).toContain('first:error');

    await first.runShutdown(deps);
    expect(events.slice(-2)).toEqual(['second:stop', 'first:stop']);
    expect(sent?.status).toBe(200);
  });
});
