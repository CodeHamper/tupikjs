import { describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { createModule } from '../module.js';

const tick = (ms = 5): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

describe('app.start and app.stop', () => {
  it('shares one run between concurrent start() calls', async () => {
    const calls: string[] = [];
    const app = createApp().onStartup(async () => {
      await tick();
      calls.push('up');
    });
    await Promise.all([app.start(), app.start()]);
    await app.start();
    expect(calls).toEqual(['up']);
  });

  it('can start again after a hook failed', async () => {
    let attempts = 0;
    const app = createApp().onStartup(() => {
      attempts += 1;
      if (attempts === 1) throw new Error('no database');
    });
    await expect(app.start()).rejects.toThrow('no database');
    // Nothing started, so nothing to stop.
    await app.stop();
    await app.start();
    expect(attempts).toBe(2);
  });

  it('runs every shutdown hook in reverse order and rethrows a single failure as it is', async () => {
    const calls: string[] = [];
    const failure = new Error('cache');
    const module = createModule('/m')
      .onShutdown(() => void calls.push('module first'))
      .onShutdown(() => {
        calls.push('module last');
        throw failure;
      });
    const app = createApp()
      .register(module)
      .onShutdown(() => void calls.push('app'));
    await app.start();
    await expect(app.stop()).rejects.toBe(failure);
    expect(calls).toEqual(['module last', 'module first', 'app']);
  });

  it('gathers several failures in one AggregateError', async () => {
    const [a, b, c] = [new Error('a'), new Error('b'), new Error('c')];
    const fail = (error: Error) => () => Promise.reject(error);
    const app = createApp()
      .onShutdown(fail(a))
      .register(createModule('/m').onShutdown(fail(b)).onShutdown(fail(c)));
    await app.start();
    const error: unknown = await app.stop().then(() => undefined, (reason: unknown) => reason);
    expect(error).toBeInstanceOf(AggregateError);
    expect((error as AggregateError).errors).toEqual([c, b, a]);
  });

  it('runs the hooks once for concurrent stop() calls, and both wait for them', async () => {
    const calls: string[] = [];
    const app = createApp().onShutdown(async () => {
      await tick();
      calls.push('down');
    });
    await app.start();
    await Promise.all([app.stop(), app.stop().then(() => calls.push('second resolved'))]);
    expect(calls).toEqual(['down', 'second resolved']);
    await app.stop();
    expect(calls).toHaveLength(2);
  });

  it('waits for a start in progress before it stops, and can start again', async () => {
    const calls: string[] = [];
    const app = createApp()
      .onStartup(async () => {
        await tick();
        calls.push('up');
      })
      .onShutdown(() => void calls.push('down'));
    const starting = app.start();
    await app.stop();
    await starting;
    expect(calls).toEqual(['up', 'down']);
    await app.start();
    await app.stop();
    expect(calls).toEqual(['up', 'down', 'up', 'down']);
  });

  it('tells a driver whether there is something to wait for', () => {
    expect(createApp().hasStartup).toBe(false);
    expect(createApp().onStartup(() => undefined).hasStartup).toBe(true);
    expect(createApp().register(createModule('/m').onStartup(() => undefined)).hasStartup).toBe(true);
  });
});
