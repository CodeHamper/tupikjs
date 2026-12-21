import cluster from 'node:cluster';
import type { Worker } from 'node:cluster';
import { once } from 'node:events';
import { createServer } from 'node:net';
import type { Server } from 'node:net';
import { availableParallelism } from 'node:os';

/** Env var the primary uses to hand the resolved port to its workers. */
const PORT_ENV = 'TUPIK_SERVE_PORT';
/**
 * IPC message a worker sends once it listens. The cluster's own `listening`
 * event does not fire for `exclusive` (SO_REUSEPORT) sockets.
 */
const LISTENING = 'tupik:listening';
/** First respawn delay after a worker dies; each further consecutive death doubles it, up to `RESPAWN_MAX_MS`. */
const RESPAWN_BASE_MS = 100;
const RESPAWN_MAX_MS = 5_000;
/** Consecutive worker deaths (none of them followed by a listening worker) before the primary stops respawning. */
const MAX_CONSECUTIVE_DEATHS = 10;

/**
 * Delay before respawning a worker after `deaths` consecutive deaths: exponential from `RESPAWN_BASE_MS`,
 * capped at `RESPAWN_MAX_MS`, so a worker that crashes on startup cannot spin the primary.
 */
export function respawnDelay(deaths: number): number {
  return Math.min(RESPAWN_MAX_MS, RESPAWN_BASE_MS * 2 ** Math.max(0, deaths - 1));
}

export interface ClusterOptions {
  /**
   * Worker processes (`node:cluster`), each running the whole entry script and
   * its own event loop. `'auto'` uses `os.availableParallelism()`.
   */
  workers?: number | 'auto';
  /**
   * Each worker binds its own socket with `SO_REUSEPORT` and the kernel spreads
   * connections, instead of the primary accepting them (round-robin). Default:
   * on where Node supports it (Linux, Node ≥ 22.12); elsewhere the cluster
   * shares one listening socket.
   */
  reusePort?: boolean;
  /**
   * Grace period (ms) for in-flight requests on shutdown, before their connections are dropped (with `workers`:
   * before workers are killed). A number >= 0; `Infinity` waits without a limit. Default 10 000.
   */
  shutdownTimeout?: number;
}

/** Handle returned by `serve` in the primary process of a multi-worker server. */
export interface ServeCluster {
  /** Resolves with the port once every worker listens. */
  readonly ready: Promise<number>;
  /** Live workers (replaced when one crashes). */
  readonly workers: readonly Worker[];
  /**
   * Graceful shutdown: workers stop accepting, finish in-flight requests and
   * exit; any still alive after `shutdownTimeout` is killed. Also runs on
   * `SIGTERM`/`SIGINT`.
   */
  close(): Promise<void>;
}

/** `listen({ reusePort })` exists from Node 22.12 (and 23.1) on; the kernel feature here is Linux's. */
export function reusePortSupported(platform: string = process.platform, version: string = process.versions.node): boolean {
  if (platform !== 'linux') return false;
  const [major = 0, minor = 0] = version.split('.').map(Number);
  return major > 23 || (major === 23 && minor >= 1) || (major === 22 && minor >= 12);
}

export function workerCount(workers: number | 'auto'): number {
  const count = workers === 'auto' ? availableParallelism() : Math.floor(workers);
  if (!Number.isFinite(count) || count < 1) throw new RangeError('workers must be a positive integer or "auto"');
  return count;
}

/** Port a worker must listen on: the primary's choice when running under `serveCluster`. */
export function workerPort(port: number): number {
  const given = cluster.isWorker ? process.env[PORT_ENV] : undefined;
  return given === undefined ? port : Number(given);
}

/**
 * Worker side: tells the primary this worker accepts connections, and closes
 * the server when the primary disconnects it (shutdown). The cluster only
 * closes the sockets it shares itself, not an `exclusive` SO_REUSEPORT one;
 * `close()` drops idle keep-alive connections and lets in-flight requests end.
 * `stop` (the app's `onShutdown` hooks) runs after that; the primary bounds both with `shutdownTimeout`.
 */
export function joinCluster(server: Server, stop: () => Promise<void>): void {
  process.once('disconnect', () => server.close(() => void stop()));
  server.once('listening', () => {
    const address = server.address();
    process.send?.({ type: LISTENING, port: typeof address === 'object' && address !== null ? address.port : 0 });
  });
}

/** Resolves with the port `worker` announced through `announceListening`. */
function listeningPort(worker: Worker): Promise<number> {
  return new Promise((resolve, reject) => {
    const onMessage = (message: { type?: unknown; port?: unknown }): void => {
      if (message?.type !== LISTENING) return;
      worker.off('message', onMessage);
      worker.off('exit', onExit);
      resolve(Number(message.port));
    };
    const onExit = (code: number): void => {
      worker.off('message', onMessage);
      reject(new Error('worker exited (code ' + code + ') before listening'));
    };
    worker.on('message', onMessage);
    worker.once('exit', onExit);
  });
}

/** A free port on `hostname` (the workers bind it right after), for `port: 0` with `reusePort`. */
async function freePort(hostname: string): Promise<number> {
  const probe = createServer();
  probe.listen(0, hostname);
  await once(probe, 'listening');
  const address = probe.address();
  const port = typeof address === 'object' && address !== null ? address.port : 0;
  await new Promise<void>((resolve) => probe.close(() => resolve()));
  return port;
}

/**
 * Primary side of `serve({ workers })`: forks the workers (they re-run the
 * entry script, where `serve` just listens), respawns a crashed one and shuts
 * them down gracefully.
 */
export function serveCluster(
  count: number,
  options: { port: number; hostname: string; reusePort: boolean; shutdownTimeout: number },
): ServeCluster {
  const workers = new Set<Worker>();
  let closing: Promise<void> | undefined;
  let env: Record<string, string> = {};
  let deaths = 0;
  /** Pending respawns: several workers can die at once, and `close()` must cancel every one. */
  const respawns = new Set<ReturnType<typeof setTimeout>>();

  const fork = (): Worker => {
    const worker = cluster.fork(env);
    workers.add(worker);
    worker.on('message', (message: { type?: unknown } | null) => {
      if (message?.type === LISTENING) deaths = 0;
    });
    worker.once('exit', () => {
      workers.delete(worker);
      if (closing !== undefined) return;
      deaths += 1;
      if (deaths > MAX_CONSECUTIVE_DEATHS) {
        console.error('[@tupik/node] workers keep exiting before they listen: not respawning');
        return;
      }
      const timer = setTimeout(() => {
        respawns.delete(timer);
        if (closing === undefined) fork();
      }, respawnDelay(deaths));
      respawns.add(timer);
    });
    return worker;
  };

  const ready = (async (): Promise<number> => {
    // With `reusePort` every worker binds itself, so port 0 must be resolved once here.
    const port = options.port === 0 && options.reusePort ? await freePort(options.hostname) : options.port;
    env = { [PORT_ENV]: String(port) };
    const listening = Array.from({ length: count }, () => listeningPort(fork()));
    const ports = await Promise.all(listening);
    return ports[0] ?? port;
  })();

  const close = (): Promise<void> => {
    for (const timer of respawns) clearTimeout(timer);
    respawns.clear();
    closing ??= Promise.all(
      [...workers].map(async (worker) => {
        if (worker.isDead()) return;
        const exited = once(worker, 'exit');
        // `setTimeout` cannot hold Infinity (it would fire at once): no timer means no limit.
        const timer = Number.isFinite(options.shutdownTimeout) ? setTimeout(() => worker.kill('SIGKILL'), options.shutdownTimeout) : undefined;
        worker.disconnect();
        await exited;
        clearTimeout(timer);
      }),
    ).then(() => {
      process.off('SIGTERM', onSignal);
      process.off('SIGINT', onSignal);
    });
    return closing;
  };
  const onSignal = (): void => {
    void close();
  };
  process.once('SIGTERM', onSignal);
  process.once('SIGINT', onSignal);

  return {
    ready,
    get workers() {
      return [...workers];
    },
    close,
  };
}
