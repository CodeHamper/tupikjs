import { EventEmitter, once } from 'node:events';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { serve } from '../server.js';
import { joinCluster, serveCluster, workerPort } from '../cluster.js';

interface FakeWorker extends EventEmitter {
  readonly env: Record<string, string>;
  disconnected: boolean;
  readonly killed: string[];
  dead: boolean;
  isDead(): boolean;
  disconnect(): void;
  kill(signal: string): void;
}

const state = vi.hoisted(() => ({
  isPrimary: true,
  isWorker: false,
  forks: [] as unknown[],
  envs: [] as Record<string, string>[],
}));

vi.mock('node:cluster', async () => {
  const { EventEmitter: Emitter } = await import('node:events');
  class Worker extends Emitter {
    readonly env: Record<string, string>;
    disconnected = false;
    readonly killed: string[] = [];
    dead = false;
    constructor(env: Record<string, string>) {
      super();
      this.env = env;
    }
    isDead(): boolean {
      return this.dead;
    }
    disconnect(): void {
      this.disconnected = true;
    }
    kill(signal: string): void {
      this.killed.push(signal);
    }
  }
  return {
    default: {
      get isPrimary(): boolean {
        return state.isPrimary;
      },
      get isWorker(): boolean {
        return state.isWorker;
      },
      fork(env: Record<string, string> = {}): Worker {
        const worker = new Worker(env);
        state.forks.push(worker);
        state.envs.push(env);
        return worker;
      },
    },
  };
});

function workerAt(index: number): FakeWorker {
  const worker = state.forks[index];
  if (worker === undefined) throw new Error('missing fake worker ' + String(index));
  return worker as FakeWorker;
}

/** Captures kernel/process signals without attaching them, so a test never reacts to a real signal. */
function captureProcessOnce(events: readonly string[]): {
  readonly captured: Map<string, ((...args: unknown[]) => void)[]>;
  restore(): void;
} {
  const captured = new Map<string, ((...args: unknown[]) => void)[]>();
  const originalOnce = process.once.bind(process);
  const spy = vi.spyOn(process, 'once').mockImplementation(((event: string | symbol, listener: (...args: unknown[]) => void) => {
    if (typeof event === 'string' && events.includes(event)) {
      const list = captured.get(event) ?? [];
      list.push(listener);
      captured.set(event, list);
      return process;
    }
    return originalOnce(event, listener);
  }) as unknown as typeof process.once);
  return { captured, restore: () => spy.mockRestore() };
}

beforeEach(() => {
  state.isPrimary = true;
  state.isWorker = false;
  state.forks.length = 0;
  state.envs.length = 0;
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  delete process.env['TUPIK_SERVE_PORT'];
});

describe('cluster helpers in-process', () => {
  it('announces listening with the worker port and stops on disconnect', () => {
    const signals = captureProcessOnce(['disconnect']);
    const sent: unknown[] = [];
    const originalSend = process.send;
    Object.defineProperty(process, 'send', {
      configurable: true,
      writable: true,
      value: (message: unknown) => {
        sent.push(message);
        return true;
      },
    });
    try {
      const events: string[] = [];
      const server = Object.assign(new EventEmitter(), {
        address: () => ({ port: 4321 }),
        close(callback?: () => void) {
          events.push('close');
          callback?.();
        },
      });
      joinCluster(server as unknown as Server, async () => {
        events.push('stop');
      });
      server.emit('listening');
      expect(sent).toEqual([{ type: 'tupik:listening', port: 4321 }]);
      signals.captured.get('disconnect')?.[0]?.();
      expect(events).toEqual(['close', 'stop']);

      const unknownAddress = Object.assign(new EventEmitter(), {
        address: () => null,
        close: (callback?: () => void) => callback?.(),
      });
      joinCluster(unknownAddress as unknown as Server, async () => undefined);
      unknownAddress.emit('listening');
      expect(sent[1]).toEqual({ type: 'tupik:listening', port: 0 });
    } finally {
      Object.defineProperty(process, 'send', { configurable: true, writable: true, value: originalSend });
    }
    signals.restore();
  });

  it('resolves workerPort from the primary choice only inside a worker', () => {
    process.env['TUPIK_SERVE_PORT'] = '6789';
    state.isWorker = true;
    expect(workerPort(3000)).toBe(6789);
    delete process.env['TUPIK_SERVE_PORT'];
    expect(workerPort(3000)).toBe(3000);
    state.isWorker = false;
    process.env['TUPIK_SERVE_PORT'] = '4444';
    expect(workerPort(3000)).toBe(3000);
  });

  it('waits for every worker to announce a free port, reseting the death count on listening', async () => {
    const signals = captureProcessOnce(['SIGTERM', 'SIGINT']);
    const handle = serveCluster(2, {
      port: 0,
      hostname: '127.0.0.1',
      reusePort: true,
      shutdownTimeout: 500,
    });
    await vi.waitFor(() => expect(state.forks).toHaveLength(2));
    const first = workerAt(0);
    const second = workerAt(1);
    const port = Number(state.envs[0]?.['TUPIK_SERVE_PORT']);
    expect(port).toBeGreaterThan(0);
    expect(state.envs[1]?.['TUPIK_SERVE_PORT']).toBe(String(port));
    first.emit('message', null);
    first.emit('message', { type: 'other' });
    first.emit('message', { type: 'tupik:listening', port });
    second.emit('message', { type: 'tupik:listening', port });
    expect(await handle.ready).toBe(port);
    expect(handle.workers).toEqual([first, second]);

    const closing = handle.close();
    expect(first.disconnected).toBe(true);
    expect(second.disconnected).toBe(true);
    first.emit('exit', 0);
    second.emit('exit', 0);
    await closing;
    signals.restore();
  });

  it('respawns a crashed worker after the backoff and cancels pending respawns on close', async () => {
    const signals = captureProcessOnce(['SIGTERM', 'SIGINT']);
    const handle = serveCluster(1, { port: 3000, hostname: '127.0.0.1', reusePort: false, shutdownTimeout: 1000 });
    const first = workerAt(0);
    first.emit('message', { type: 'tupik:listening', port: 3000 });
    await handle.ready;

    first.emit('exit', 1);
    await vi.waitFor(() => expect(state.forks).toHaveLength(2));
    const second = workerAt(1);
    expect(second.disconnected).toBe(false);
    // A listening worker resets the consecutive death count before close cancels the next timer.
    second.emit('message', { type: 'tupik:listening', port: 3000 });
    second.emit('exit', 1);
    await vi.waitFor(() => expect(state.forks).toHaveLength(3));
    const third = workerAt(2);
    third.emit('exit', 1);
    const closing = handle.close();
    // The pending respawn timer must have been cleared by close: wait the backoff and see no fourth fork.
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(state.forks).toHaveLength(3);
    await closing;
    signals.restore();
  });

  it('stops respawning after ten consecutive deaths before listening', async () => {
    vi.useFakeTimers();
    const signals = captureProcessOnce(['SIGTERM', 'SIGINT']);
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const handle = serveCluster(1, { port: 3000, hostname: '127.0.0.1', reusePort: false, shutdownTimeout: Number.POSITIVE_INFINITY });
    void handle.ready.catch(() => undefined);
    let current = workerAt(0);
    for (let death = 1; death <= 11; death += 1) {
      current.emit('exit', 1);
      await vi.advanceTimersByTimeAsync(5000);
      if (death <= 10) {
        expect(state.forks).toHaveLength(death + 1);
        current = workerAt(death);
      } else {
        expect(state.forks).toHaveLength(11);
      }
    }
    expect(logged).toHaveBeenCalledWith('[@tupik/node] workers keep exiting before they listen: not respawning');
    await handle.close();
    signals.restore();
  });

  it('kills a worker that outlives shutdownTimeout and skips an already dead worker', async () => {
    vi.useFakeTimers();
    const signals = captureProcessOnce(['SIGTERM', 'SIGINT']);
    const handle = serveCluster(1, { port: 3000, hostname: '127.0.0.1', reusePort: false, shutdownTimeout: 50 });
    const worker = workerAt(0);
    worker.emit('message', { type: 'tupik:listening', port: 3000 });
    await handle.ready;
    const closing = handle.close();
    expect(worker.disconnected).toBe(true);
    expect(worker.killed).toEqual([]);
    await vi.advanceTimersByTimeAsync(50);
    expect(worker.killed).toEqual(['SIGKILL']);
    worker.emit('exit', 0);
    await closing;

    const deadHandle = serveCluster(1, { port: 3000, hostname: '127.0.0.1', reusePort: false, shutdownTimeout: 100 });
    const deadWorker = workerAt(1);
    deadWorker.dead = true;
    await deadHandle.close();
    expect(deadWorker.disconnected).toBe(false);
    signals.restore();
  });

  it('closes on SIGTERM from the primary process', async () => {
    const signals = captureProcessOnce(['SIGTERM', 'SIGINT']);
    const handle = serveCluster(1, { port: 3000, hostname: '127.0.0.1', reusePort: false, shutdownTimeout: 1000 });
    const worker = workerAt(0);
    worker.emit('message', { type: 'tupik:listening', port: 3000 });
    await handle.ready;
    const onSignal = signals.captured.get('SIGTERM')?.[0];
    expect(onSignal).toBeDefined();
    onSignal?.('SIGTERM');
    expect(worker.disconnected).toBe(true);
    worker.emit('exit', 0);
    await new Promise((resolve) => setImmediate(resolve));
    signals.restore();
  });

  it('serve() routes clustered primary calls to serveCluster', async () => {
    const signals = captureProcessOnce(['SIGTERM', 'SIGINT']);
    const handle = serve({ fetch: async () => new Response('ok') }, { port: 3100, workers: 1, reusePort: false, shutdownTimeout: 100 });
    if (!('ready' in handle)) throw new Error('expected a cluster handle');
    const worker = workerAt(0);
    worker.emit('message', { type: 'tupik:listening', port: 3100 });
    expect(await handle.ready).toBe(3100);
    const closing = handle.close();
    worker.emit('exit', 0);
    await closing;
    signals.restore();
  });

  it('serve() joins the cluster in a worker process and stops on disconnect', async () => {
    state.isPrimary = false;
    state.isWorker = true;
    const signals = captureProcessOnce(['disconnect']);
    const server = serve({ fetch: async () => new Response('ok') }, { port: 0, workers: 1, reusePort: false });
    if (!('listening' in server)) throw new Error('expected a server');
    await once(server, 'listening');
    const port = (server.address() as AddressInfo).port;
    expect(port).toBeGreaterThan(0);
    const disconnect = signals.captured.get('disconnect')?.[0];
    expect(disconnect).toBeDefined();
    disconnect?.();
    await once(server, 'close');
    expect(server.listening).toBe(false);
    signals.restore();
  });
});
