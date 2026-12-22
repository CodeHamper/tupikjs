import type { Server } from 'node:http';

/** How often idle keep-alive sockets are closed while draining. */
const IDLE_SWEEP_MS = 50;

const SIGNALS = ['SIGTERM', 'SIGINT'] as const;
type ShutdownSignal = (typeof SIGNALS)[number];

/** The part of `process` the signal handling uses (replaceable in tests). */
export interface SignalProcess {
  readonly pid: number;
  on(signal: ShutdownSignal, listener: (signal: ShutdownSignal) => void): void;
  off(signal: ShutdownSignal, listener: (signal: ShutdownSignal) => void): void;
  listenerCount(signal: ShutdownSignal): number;
  kill(pid: number, signal: ShutdownSignal): void;
}

/** The `shutdownTimeout` option, validated: a number >= 0 (`Infinity` waits without a limit). Default 10 000. */
export function shutdownTimeoutOf(value: number | undefined): number {
  if (value === undefined) return 10_000;
  if (typeof value !== 'number' || Number.isNaN(value) || value < 0) {
    throw new RangeError('shutdownTimeout must be a number >= 0, received ' + String(value));
  }
  return value;
}

/**
 * Graceful stop of one server: no new connections, requests in flight run to
 * their end, and each keep-alive socket is closed as soon as it is idle
 * (`server.close()` alone would wait for `keepAliveTimeout` on the sockets
 * that were busy when it was called). After `timeoutMs` whatever is still
 * open is dropped. Resolves once the server is closed: `true` when everything
 * ended in time, `false` when connections had to be dropped.
 */
export function drain(server: Server, timeoutMs: number): Promise<boolean> {
  return new Promise((resolve) => {
    let dropped = false;
    const sweep = setInterval(() => server.closeIdleConnections(), IDLE_SWEEP_MS);
    // `setTimeout` cannot hold Infinity (it would fire at once): no timer means no limit.
    const force = Number.isFinite(timeoutMs)
      ? setTimeout(() => {
          dropped = true;
          server.closeAllConnections();
        }, timeoutMs)
      : undefined;
    // The callback also runs (with an error) for a server that is not listening: nothing is left to wait for.
    server.close(() => {
      clearInterval(sweep);
      clearTimeout(force);
      resolve(!dropped);
    });
  });
}

/**
 * Signal handling shared by the servers of one process: `watch(server,
 * timeoutMs)` drains the server on `SIGTERM`/`SIGINT`. One listener per
 * signal serves every watched server and is removed when the last one closes.
 * `stop` (the app's `onShutdown` hooks) runs once every server is drained.
 *
 * On a signal the listeners are removed first, so a second signal ends the
 * process at once. When every `stop` is done the signal is sent again,
 * which ends the process the way it would have ended without a listener, even
 * with timers or pools still open; an application with its own listener for
 * the signal keeps control of the exit instead.
 */
export function signalDrain(proc: SignalProcess = process): (server: Server, timeoutMs: number, stop?: () => Promise<void>) => void {
  const watched = new Map<Server, { readonly timeoutMs: number; readonly stop: (() => Promise<void>) | undefined }>();
  const uninstall = (): void => {
    for (const signal of SIGNALS) proc.off(signal, onSignal);
  };
  const onSignal = (signal: ShutdownSignal): void => {
    const servers = [...watched];
    watched.clear();
    uninstall();
    void Promise.all(servers.map(([server, { timeoutMs }]) => drain(server, timeoutMs)))
      // After every drain: one app may answer on several servers.
      .then(() => Promise.all(servers.map(([, { stop }]) => stop?.())))
      .then(() => {
        if (proc.listenerCount(signal) === 0) proc.kill(proc.pid, signal);
      });
  };
  return (server, timeoutMs, stop) => {
    if (watched.size === 0) for (const signal of SIGNALS) proc.on(signal, onSignal);
    watched.set(server, { timeoutMs, stop });
    server.once('close', () => {
      if (watched.delete(server) && watched.size === 0) uninstall();
    });
  };
}

/** Drains `server`, then runs `stop`, when this process receives `SIGTERM` or `SIGINT`. */
export const drainOnSignals = signalDrain();
