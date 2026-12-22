import type { Server } from 'node:http';

/** The lifecycle side of a `@tupik/core` app. */
interface LifecycleApp {
  /** False when no `onStartup` hook is registered: there is nothing to wait for before listening. */
  readonly hasStartup?: boolean;
  start(): Promise<void>;
  stop(): Promise<void>;
}

/** Same registry key as `ACCEPTS_REQUEST_LIKE` in `@tupik/core`: tells its apps from other objects with a `start`. */
const TUPIK_APP = Symbol.for('tupik.acceptsRequestLike');

function lifecycleOf(app: object): LifecycleApp | undefined {
  const candidate = app as Partial<LifecycleApp> & { readonly [TUPIK_APP]?: unknown };
  return candidate[TUPIK_APP] === true && typeof candidate.start === 'function' && typeof candidate.stop === 'function'
    ? (candidate as LifecycleApp)
    : undefined;
}

/**
 * Runs `listen` once the app's `onStartup` hooks are done: at once (synchronously) when it has none. A failing
 * hook is emitted as the server's `'error'`, like a port in use, so it ends the process unless someone handles
 * it. A server closed meanwhile (a signal during a slow startup) does not listen.
 */
export function listenWhenStarted(app: object, server: Server, listen: () => void): void {
  const lifecycle = lifecycleOf(app);
  const started = lifecycle?.start();
  if (started === undefined || lifecycle?.hasStartup === false) {
    listen();
    return;
  }
  let closed = false;
  const { close } = server;
  server.close = (callback) => {
    closed = true;
    return close.call(server, callback);
  };
  started.then(
    () => {
      server.close = close;
      if (!closed) listen();
    },
    (error: unknown) => {
      server.close = close;
      // Outside the promise: an unhandled 'error' event is then an uncaught exception with its own stack.
      process.nextTick(() => server.emit('error', error));
    },
  );
}

/**
 * Runs the app's `onShutdown` hooks for at most `timeoutMs`. Never rejects: a failure or a timeout is logged, so
 * the process still ends.
 */
export async function stopApp(app: object, timeoutMs: number): Promise<void> {
  const lifecycle = lifecycleOf(app);
  if (lifecycle === undefined) return;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const stopped = lifecycle.stop().catch((error: unknown) => {
    console.error('[@tupik/node] onShutdown hook failed:', error);
  });
  // `setTimeout` cannot hold Infinity (it would fire at once): no timer means no limit.
  if (!Number.isFinite(timeoutMs)) return stopped;
  const limit = new Promise<void>((resolve) => {
    timer = setTimeout(() => {
      console.error('[@tupik/node] onShutdown hooks still running after ' + timeoutMs + ' ms: not waiting for them');
      resolve();
    }, timeoutMs);
  });
  await Promise.race([stopped, limit]);
  clearTimeout(timer);
}
