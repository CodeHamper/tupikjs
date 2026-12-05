import { describe, expect, it, vi } from 'vitest';
import { createApp, createModule } from '@tupik/core';
import type { ExecutionContextLike } from '@tupik/core';
import { createEdgeWorker } from '../index.js';
import type { ForwardableEmailMessageLike, MessageBatchLike, MessageLike, ScheduledControllerLike } from '../index.js';

interface Env {
  readonly NAME: string;
}

const env: Env = { NAME: 'tupik' };

function app() {
  return createApp().register(createModule().access('public').get('/', { handler: (ctx) => ctx.json({ ok: true }) }));
}

function executionCtx(): ExecutionContextLike & { readonly waited: Promise<unknown>[] } {
  const waited: Promise<unknown>[] = [];
  return { waited, waitUntil: (promise) => void waited.push(promise), passThroughOnException: () => undefined };
}

function message<TBody>(id: string, body: TBody): MessageLike<TBody> & { acked: boolean; retried: { delaySeconds?: number } | undefined } {
  const msg = {
    id,
    body,
    attempts: 1,
    timestamp: new Date(0),
    acked: false,
    retried: undefined as { delaySeconds?: number } | undefined,
    ack() {
      msg.acked = true;
    },
    retry(options?: { delaySeconds?: number }) {
      msg.retried = options ?? {};
    },
  };
  return msg;
}

function batch<TBody>(messages: MessageLike<TBody>[]): MessageBatchLike<TBody> & { ackedAll: boolean } {
  const result = {
    queue: 'jobs',
    messages,
    ackedAll: false,
    ackAll() {
      result.ackedAll = true;
    },
    retryAll: () => undefined,
  };
  return result;
}

describe('createEdgeWorker handlers', () => {
  it('only exposes fetch when no other handler is given', () => {
    const worker = createEdgeWorker(app());
    expect(Object.keys(worker)).toEqual(['fetch']);
  });

  it('forwards scheduled events with the controller, env and ctx', async () => {
    const scheduled = vi.fn<(controller: ScheduledControllerLike, env: Env, ctx: ExecutionContextLike) => void>();
    const worker = createEdgeWorker<Env>(app(), { scheduled });
    const controller: ScheduledControllerLike = { cron: '0 * * * *', scheduledTime: 0, noRetry: () => undefined };
    const ctx = executionCtx();
    await worker.scheduled?.(controller, env, ctx);
    expect(scheduled).toHaveBeenCalledWith(controller, env, ctx);
  });

  it('passes the whole batch to a function queue handler', async () => {
    const seen: string[] = [];
    const worker = createEdgeWorker<Env>(app(), {
      queue: (incoming: MessageBatchLike<{ to: string }>, platformEnv) => {
        for (const msg of incoming.messages) seen.push(`${platformEnv.NAME}:${msg.body.to}`);
        incoming.ackAll();
      },
    });
    const incoming = batch([message('1', { to: 'a' }), message('2', { to: 'b' })]);
    await worker.queue?.(incoming, env, executionCtx());
    expect(seen).toEqual(['tupik:a', 'tupik:b']);
    expect(incoming.ackedAll).toBe(true);
  });

  it('acks each message that a per-message consumer handles and retries the ones that throw', async () => {
    const onError = vi.fn();
    const worker = createEdgeWorker<Env>(app(), {
      queue: {
        message: (body: { fail: boolean }) => {
          if (body.fail) throw new TypeError('provider down');
        },
        retryDelaySeconds: 30,
        onError,
      },
    });
    const ok = message('ok', { fail: false });
    const bad = message('bad', { fail: true });
    const after = message('after', { fail: false });
    await worker.queue?.(batch([ok, bad, after]), env, executionCtx());
    expect(ok.acked).toBe(true);
    expect(bad.acked).toBe(false);
    expect(bad.retried).toEqual({ delaySeconds: 30 });
    expect(after.acked).toBe(true);
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError).toHaveBeenCalledWith(expect.any(TypeError), { queue: 'jobs', messageId: 'bad', attempts: 1 });
  });

  it('keeps the batch going when the onError of a failed message throws', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const seen: string[] = [];
    const worker = createEdgeWorker<Env>(app(), {
      queue: {
        message: (body: { fail: boolean }) => {
          if (body.fail) throw new Error('provider down');
          seen.push('ran');
        },
        onError: () => {
          throw new Error('reporter down');
        },
      },
    });
    const bad = message('bad', { fail: true });
    const after = message('after', { fail: false });
    await expect(worker.queue?.(batch([bad, after]), env, executionCtx())).resolves.toBeUndefined();
    expect(bad.retried).toEqual({});
    expect(after.acked).toBe(true);
    expect(seen).toEqual(['ran']);
    expect(log).toHaveBeenCalledWith('[tupik] queue jobs message bad reporter failed: Error');
    log.mockRestore();
  });

  it('logs a failed message by error name only when there is no onError', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const worker = createEdgeWorker<Env>(app(), {
      queue: {
        message: () => {
          throw new Error('secret token abc123 leaked in the message');
        },
      },
    });
    const bad = message('m1', { any: 1 });
    await worker.queue?.(batch([bad]), env, executionCtx());
    expect(bad.retried).toEqual({});
    expect(log).toHaveBeenCalledTimes(1);
    const logged = log.mock.calls.flat().map(String).join(' ');
    expect(logged).toContain('Error');
    expect(logged).toContain('m1');
    expect(logged).not.toContain('secret token');
    log.mockRestore();
  });

  it('forwards inbound email to the email handler', async () => {
    const email = vi.fn<(message: ForwardableEmailMessageLike, env: Env, ctx: ExecutionContextLike) => void>();
    const worker = createEdgeWorker<Env>(app(), { email });
    const inbound: ForwardableEmailMessageLike = {
      from: 'a@example.com',
      to: 'b@example.com',
      headers: new Headers(),
      raw: new ReadableStream(),
      rawSize: 0,
      setReject: () => undefined,
      forward: async () => undefined,
    };
    const ctx = executionCtx();
    await worker.email?.(inbound, env, ctx);
    expect(email).toHaveBeenCalledWith(inbound, env, ctx);
  });

  it('keeps fetch working next to the other handlers', async () => {
    const worker = createEdgeWorker<Env>(app(), { scheduled: () => undefined });
    const response = await worker.fetch(new Request('http://edge/'), env);
    await expect(response.json()).resolves.toEqual({ ok: true });
  });
});
