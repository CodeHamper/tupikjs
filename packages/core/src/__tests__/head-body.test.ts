import { describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { createModule } from '../module.js';

describe('HEAD on a streaming GET route', () => {
  it('cancels the streamed body instead of leaving it open', async () => {
    let cancelled = 0;
    const app = createApp();
    app.register(
      createModule().access('public').get('/events', {
        handler: (ctx) => ctx.stream(new ReadableStream({ cancel: () => void (cancelled += 1) })),
      }),
    );
    const response = await app.fetch(new Request('http://localhost/events', { method: 'HEAD' }));
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(response.status).toBe(200);
    expect(cancelled).toBe(1);
  });
});

describe('a method name taken from a request', () => {
  it('is not matched against inherited object properties', async () => {
    const app = createApp();
    app.register(createModule().access('public').get('/p', { handler: () => ({ ok: true }) }));
    const response = await app.fetch(new Request('http://localhost/p', { method: '__proto__' }));
    expect(response.status).toBe(405);
    expect(Object.keys(Object.prototype)).toEqual([]);
  });
});
