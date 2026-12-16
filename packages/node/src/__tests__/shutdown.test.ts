import { spawn } from 'node:child_process';
import { EventEmitter, once } from 'node:events';
import { Agent, request } from 'node:http';
import type { IncomingMessage, Server } from 'node:http';
import { createRequire } from 'node:module';
import { connect } from 'node:net';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import { serve } from '../server.js';
import type { NodeApp } from '../server.js';
import { drain, signalDrain } from '../shutdown.js';
import type { SignalProcess } from '../shutdown.js';

/** App whose `/slow` answers when `release()` is called and whose other paths answer at once. */
function gatedApp(): { app: NodeApp; release: () => void; entered: Promise<void> } {
  let release: () => void = () => undefined;
  const gate = new Promise<void>((resolve) => (release = resolve));
  let enter: () => void = () => undefined;
  const entered = new Promise<void>((resolve) => (enter = resolve));
  const app: NodeApp = {
    async fetch(req) {
      if (new URL(req.url).pathname === '/slow') {
        enter();
        await gate;
      }
      return new Response('ok');
    },
  };
  return { app, release, entered };
}

async function listening(server: Server): Promise<number> {
  if (!server.listening) await once(server, 'listening');
  const address = server.address();
  if (address === null || typeof address === 'string') throw new Error('no address');
  return address.port;
}

/** GET over `agent`; resolves with the status and body once the response ended. */
function get(port: number, path: string, agent: Agent): Promise<{ status: number; body: string; connection: string | undefined }> {
  return new Promise((resolve, reject) => {
    const req = request({ host: '127.0.0.1', port, path, agent }, (res: IncomingMessage) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (chunk: string) => (body += chunk));
      res.on('end', () => resolve({ status: res.statusCode ?? 0, body, connection: res.headers.connection }));
    });
    req.on('error', reject);
    req.end();
  });
}

function refused(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = connect(port, '127.0.0.1');
    socket.once('connect', () => {
      socket.destroy();
      resolve(false);
    });
    socket.once('error', () => resolve(true));
  });
}

/** A process stand-in: an emitter of signals that records `kill` calls. */
function fakeProcess(): SignalProcess & { emitter: EventEmitter; kills: string[] } {
  const emitter = new EventEmitter();
  const kills: string[] = [];
  return {
    emitter,
    kills,
    pid: 4321,
    on: (signal, listener) => void emitter.on(signal, listener),
    off: (signal, listener) => void emitter.off(signal, listener),
    listenerCount: (signal) => emitter.listenerCount(signal),
    kill: (pid, signal) => void kills.push(pid + ' ' + signal),
  };
}

describe('drain', () => {
  it('stops accepting, lets the request in flight finish and closes its keep-alive socket', async () => {
    const { app, release, entered } = gatedApp();
    // A long keep-alive: only the drain can close the socket within the test.
    const server = serve(app, { port: 0, gracefulShutdown: false, keepAliveTimeout: 60_000 });
    const port = await listening(server);
    const agent = new Agent({ keepAlive: true, maxSockets: 1 });
    try {
      expect((await get(port, '/', agent)).status).toBe(200);
      const slow = get(port, '/slow', agent);
      await entered;

      const started = Date.now();
      const drained = drain(server, 10_000);
      await new Promise((resolve) => setTimeout(resolve, 60));
      expect(await refused(port)).toBe(true);
      release();
      expect(await slow).toMatchObject({ status: 200, body: 'ok' });
      expect(await drained).toBe(true);
      expect(Date.now() - started).toBeLessThan(5_000);
      expect(server.listening).toBe(false);
    } finally {
      agent.destroy();
      server.closeAllConnections();
    }
  });

  it('closes idle keep-alive sockets at once', async () => {
    const server = serve(gatedApp().app, { port: 0, gracefulShutdown: false, keepAliveTimeout: 60_000 });
    const port = await listening(server);
    const agent = new Agent({ keepAlive: true });
    try {
      await get(port, '/', agent);
      const started = Date.now();
      expect(await drain(server, 10_000)).toBe(true);
      expect(Date.now() - started).toBeLessThan(1_000);
    } finally {
      agent.destroy();
    }
  });

  it('drops what is still running after the timeout and reports it', async () => {
    const { app, entered } = gatedApp();
    const server = serve(app, { port: 0, gracefulShutdown: false, onError: () => undefined });
    const port = await listening(server);
    const agent = new Agent();
    const slow = get(port, '/slow', agent).then(
      () => 'answered',
      () => 'dropped',
    );
    await entered;
    const started = Date.now();
    expect(await drain(server, 80)).toBe(false);
    expect(Date.now() - started).toBeGreaterThanOrEqual(70);
    expect(await slow).toBe('dropped');
    expect(server.listening).toBe(false);
    agent.destroy();
  });

  it('waits without a limit when the timeout is Infinity, and resolves for a server already closed', async () => {
    const { app, release, entered } = gatedApp();
    const server = serve(app, { port: 0, gracefulShutdown: false });
    const port = await listening(server);
    const agent = new Agent();
    const slow = get(port, '/slow', agent);
    await entered;
    const drained = drain(server, Number.POSITIVE_INFINITY);
    await new Promise((resolve) => setTimeout(resolve, 100));
    release();
    expect((await slow).status).toBe(200);
    expect(await drained).toBe(true);
    expect(await drain(server, 1_000)).toBe(true);
    agent.destroy();
  });
});

describe('signalDrain', () => {
  it('drains every watched server on a signal, then ends the process with the same signal', async () => {
    const proc = fakeProcess();
    const watch = signalDrain(proc);
    const first = gatedApp();
    const a = serve(first.app, { port: 0, gracefulShutdown: false });
    const b = serve(gatedApp().app, { port: 0, gracefulShutdown: false });
    const port = await listening(a);
    await listening(b);
    watch(a, 10_000);
    watch(b, 10_000);
    expect(proc.listenerCount('SIGTERM')).toBe(1);
    expect(proc.listenerCount('SIGINT')).toBe(1);

    const agent = new Agent();
    const slow = get(port, '/slow', agent);
    await first.entered;
    proc.emitter.emit('SIGTERM', 'SIGTERM');
    // Listeners leave at once: a second signal gets the default (immediate) behaviour.
    expect(proc.listenerCount('SIGTERM')).toBe(0);
    expect(proc.listenerCount('SIGINT')).toBe(0);
    await once(b, 'close');
    // `b` is closed, `a` still answers its request: the process must not be ended yet.
    expect(proc.kills).toEqual([]);
    first.release();
    expect((await slow).status).toBe(200);
    if (a.listening) await once(a, 'close');
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(proc.kills).toEqual(['4321 SIGTERM']);
    agent.destroy();
  });

  it('leaves the exit to the application when it has its own listener for the signal', async () => {
    const proc = fakeProcess();
    const server = serve(gatedApp().app, { port: 0, gracefulShutdown: false });
    await listening(server);
    signalDrain(proc)(server, 1_000);
    proc.emitter.on('SIGINT', () => undefined);
    proc.emitter.emit('SIGINT', 'SIGINT');
    await once(server, 'close');
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(proc.kills).toEqual([]);
  });

  it('removes its listeners when the last watched server closes', async () => {
    const proc = fakeProcess();
    const watch = signalDrain(proc);
    const a = serve(gatedApp().app, { port: 0, gracefulShutdown: false });
    const b = serve(gatedApp().app, { port: 0, gracefulShutdown: false });
    await Promise.all([listening(a), listening(b)]);
    watch(a, 1_000);
    watch(b, 1_000);
    a.close();
    await once(a, 'close');
    expect(proc.listenerCount('SIGTERM')).toBe(1);
    b.close();
    await once(b, 'close');
    expect(proc.listenerCount('SIGTERM')).toBe(0);
    expect(proc.listenerCount('SIGINT')).toBe(0);
  });
});

describe('serve() and process signals', () => {
  it('listens for SIGTERM and SIGINT until the server closes; gracefulShutdown: false does not', async () => {
    const before = { term: process.listenerCount('SIGTERM'), int: process.listenerCount('SIGINT') };
    const quiet = serve(gatedApp().app, { port: 0, gracefulShutdown: false });
    expect(process.listenerCount('SIGTERM')).toBe(before.term);
    const server = serve(gatedApp().app, { port: 0 });
    const other = serve(gatedApp().app, { port: 0 });
    await Promise.all([listening(quiet), listening(server), listening(other)]);
    // One listener per signal, however many servers.
    expect(process.listenerCount('SIGTERM')).toBe(before.term + 1);
    expect(process.listenerCount('SIGINT')).toBe(before.int + 1);
    for (const each of [quiet, server, other]) {
      each.close();
      await once(each, 'close');
    }
    expect(process.listenerCount('SIGTERM')).toBe(before.term);
    expect(process.listenerCount('SIGINT')).toBe(before.int);
  });

  it('rejects a shutdownTimeout that is not a number >= 0', () => {
    for (const shutdownTimeout of [Number.NaN, -1]) {
      expect(() => serve(gatedApp().app, { port: 0, shutdownTimeout })).toThrow(RangeError);
    }
  });

  const fixture = fileURLToPath(new URL('./fixtures/drain-app.ts', import.meta.url));
  const tsx = pathToFileURL(createRequire(import.meta.url).resolve('tsx/esm')).href;

  it.skipIf(process.platform === 'win32').each([
    ['nothing else running', '0'],
    ['a timer still running', '1'],
  ])('SIGTERM answers the request in flight, then the process ends (%s)', async (_label, keepAlive) => {
    const child = spawn(process.execPath, ['--import', tsx, fixture], {
      env: { ...process.env, KEEP_ALIVE: keepAlive },
      stdio: ['ignore', 'pipe', 'inherit'],
    });
    try {
      let out = '';
      child.stdout?.setEncoding('utf8');
      const port = await new Promise<string>((resolve, reject) => {
        child.stdout?.on('data', (chunk: string) => {
          out += chunk;
          const match = /READY (\d+)/.exec(out);
          if (match?.[1] !== undefined) resolve(match[1]);
        });
        child.once('exit', (code) => reject(new Error('server exited early: ' + String(code))));
      });
      const base = 'http://127.0.0.1:' + port;
      const slow = fetch(base + '/slow').then(async (response) => response.json());
      await new Promise((resolve) => setTimeout(resolve, 50));
      const exited = once(child, 'exit');
      child.kill('SIGTERM');
      expect(await slow).toEqual({ slow: true });
      const [code, signal] = (await exited) as [number | null, string | null];
      expect([code, signal]).toEqual([null, 'SIGTERM']);
      await expect(fetch(base + '/slow')).rejects.toThrow();
    } finally {
      if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
    }
  }, 20_000);
});
