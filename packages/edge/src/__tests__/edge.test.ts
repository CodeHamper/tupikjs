import { describe, expect, it } from 'vitest';
import { createApp, createModule } from '@tupik/core';
import { createEdgeWorker, toEdgeHandler } from '../index.js';

function app() {
  return createApp().register(
    createModule().access('public').get('/users/:id', { handler: (ctx) => ctx.json({ id: ctx.params.id }) }),
  );
}

describe('@tupik/edge', () => {
  it('toEdgeHandler forwards the request with zero conversion', async () => {
    const handler = toEdgeHandler(app());
    const response = await handler(new Request('http://edge/users/7'));
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ id: '7' });
  });

  it('createEdgeWorker returns a Worker-style fetch export', async () => {
    const worker = createEdgeWorker(app());
    const response = await worker.fetch(new Request('http://edge/nope'));
    expect(response.status).toBe(404);
  });
});
