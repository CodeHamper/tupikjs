import { describe, expect, expectTypeOf, it } from 'vitest';
import { createApp, createModule } from '@tupik/core';
import { createEdgeWorker, getEnv, toEdgeHandler } from '../index.js';
import type { ExecutionContextLike } from '../index.js';

interface Env {
  GREETING: string;
}

describe('M14 — Workers env and ExecutionContext reach the handler', () => {
  it('exposes env and waitUntil through ctx.runtime', async () => {
    const pending: Promise<unknown>[] = [];
    const executionCtx: ExecutionContextLike = { waitUntil: (promise) => { pending.push(promise); } };
    const app = createApp().register(
      createModule().access('public').get('/hi', {
        handler: (ctx) => {
          const env = getEnv<Env>(ctx);
          expectTypeOf(env).toEqualTypeOf<Env>();
          ctx.runtime.executionCtx?.waitUntil(Promise.resolve('bg'));
          return { greeting: env.GREETING };
        },
      }),
    );

    const worker = createEdgeWorker<Env>(app);
    const response = await worker.fetch(new Request('http://edge/hi'), { GREETING: 'olá' }, executionCtx);

    await expect(response.json()).resolves.toEqual({ greeting: 'olá' });
    expect(pending).toHaveLength(1);
  });

  it('keeps working without env (Deno/Fastly style)', async () => {
    const app = createApp().register(
      createModule().access('public').get('/env', { handler: (ctx) => ({ hasEnv: ctx.runtime.env !== undefined }) }),
    );
    const response = await toEdgeHandler(app)(new Request('http://edge/env'));
    await expect(response.json()).resolves.toEqual({ hasEnv: false });
  });

  it('getEnv throws when no env was provided', async () => {
    const app = createApp().register(
      createModule().access('public').get('/env', { handler: (ctx) => ({ env: getEnv<Env>(ctx) }) }),
    );
    const response = await toEdgeHandler(app)(new Request('http://edge/env'));
    expect(response.status).toBe(500);
  });
});
