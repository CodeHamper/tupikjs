import { spawn } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import type { Server } from 'node:http';
import { createRequire } from 'node:module';
import { connect } from 'node:net';
import type { AddressInfo } from 'node:net';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp, createModule } from '@tupik/core';
import type { AppOptions } from '@tupik/core';
import { stopApp } from '../lifecycle.js';
import { serve } from '../server.js';
import type { NodeApp } from '../server.js';

const fixture = fileURLToPath(new URL('./fixtures/lifecycle-app.ts', import.meta.url));
const tsx = pathToFileURL(createRequire(import.meta.url).resolve('tsx/esm')).href;

function run(env: Record<string, string>): { child: ChildProcess; out: () => string; err: () => string; port: Promise<string> } {
  const child = spawn(process.execPath, ['--import', tsx, fixture], { env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
  let out = '';
  let err = '';
  child.stdout?.setEncoding('utf8');
  child.stderr?.setEncoding('utf8').on('data', (chunk: string) => (err += chunk));
  const port = new Promise<string>((resolve, reject) => {
    child.stdout?.on('data', (chunk: string) => {
      out += chunk;
      const match = /READY (\d+)/.exec(out);
      if (match?.[1] !== undefined) resolve(match[1]);
    });
    child.once('exit', (code) => reject(new Error('exited before listening: ' + String(code))));
  });
  port.catch(() => undefined);
  return { child, out: () => out, err: () => err, port };
}

const close = async (server: Server): Promise<void> => {
  server.close();
  await once(server, 'close');
};

describe.skipIf(process.platform === 'win32')('serve() in a process of its own', () => {
  const children: ChildProcess[] = [];
  const start = (env: Record<string, string> = {}): ReturnType<typeof run> => {
    const started = run(env);
    children.push(started.child);
    return started;
  };
  afterEach(() => {
    for (const child of children.splice(0)) if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
  });

  it.each(['SIGTERM', 'SIGINT'] as const)('runs onStartup before listening and onShutdown after the drain on %s', async (signal) => {
    const { child, out, port } = start();
    const slow = fetch(`http://127.0.0.1:${await port}/slow`).then((response) => response.json());
    await new Promise((resolve) => setTimeout(resolve, 50));
    const exited = once(child, 'close');
    child.kill(signal);
    // The pool is still open for the request in flight.
    expect(await slow).toEqual({ open: true });
    expect(await exited).toEqual([null, signal]);
    expect(out().replace(/\d+/, '')).toBe('STARTUP\nREADY \nSHUTDOWN last\nSHUTDOWN first\n');
  }, 20_000);

  it('runs the other hooks and still ends when a shutdown hook fails', async () => {
    const { child, out, err, port } = start({ FAIL: 'shutdown' });
    await port;
    const exited = once(child, 'close');
    child.kill('SIGTERM');
    expect(await exited).toEqual([null, 'SIGTERM']);
    expect(out()).toContain('SHUTDOWN last\nSHUTDOWN first\n');
    expect(err()).toContain('cache already closed');
  }, 20_000);

  it('does not listen when a startup hook fails, and exits with an error', async () => {
    const { child, out, err } = start({ FAIL: 'startup' });
    expect(await once(child, 'close')).toEqual([1, null]);
    expect(out()).toBe('');
    expect(err()).toContain('no database');
  }, 20_000);

  it('runs the hooks in each worker of a cluster', async () => {
    const { child, out, port } = start({ WORKERS: '2' });
    await port;
    const exited = once(child, 'close');
    child.kill('SIGTERM');
    await exited;
    for (const line of ['STARTUP', 'SHUTDOWN last', 'SHUTDOWN first']) expect(out().split('\n').filter((found) => found === line)).toHaveLength(2);
  }, 30_000);
});

describe('serve() and app.start()', () => {
  it('listens at once when the app has no startup hook or is not a Tupik app', async () => {
    const start = vi.fn();
    const foreign = { fetch: () => Promise.resolve(new Response('ok')), start } as NodeApp;
    for (const app of [createApp(), foreign]) {
      const server = serve(app, { gracefulShutdown: false });
      await once(server, 'listening');
      await close(server);
      // `listen` runs inside `serve`, so a bad port still throws from it.
      expect(() => serve(app, { port: 70_000, gracefulShutdown: false })).toThrow(RangeError);
    }
    expect(start).not.toHaveBeenCalled();
  });

  it('emits a startup failure as the server error', async () => {
    const failure = new Error('no database');
    const server = serve(createApp().onStartup(() => Promise.reject(failure)), { gracefulShutdown: false });
    const [error] = (await once(server, 'listening').catch((reason: unknown) => [reason])) as unknown[];
    expect(error).toBe(failure);
    expect(server.listening).toBe(false);
  });

  it('does not listen when it was closed during the startup', async () => {
    let ready: () => void = () => undefined;
    const app = createApp().onStartup(() => new Promise<void>((resolve) => (ready = resolve)));
    const server = serve(app, { gracefulShutdown: false });
    const closed = vi.fn();
    server.close(closed);
    await new Promise((resolve) => setTimeout(resolve, 5));
    ready();
    await app.start();
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(server.listening).toBe(false);
    expect(closed).toHaveBeenCalledTimes(1);
  });

  it('stops waiting for a hook that hangs, and says so', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const app = createApp().onShutdown(() => new Promise<void>(() => undefined));
    await app.start();
    await stopApp(app, 20);
    expect(String(log.mock.calls[0]?.[0])).toContain('20 ms');
    log.mockRestore();
    await stopApp({}, 20);
  });
});

describe('errors answered by the driver', () => {
  const app = (options: AppOptions) => createApp(options).register(createModule().post('/', { access: 'public', handler: () => 'ok' }));

  /** Status line, content type and body of one raw exchange. */
  async function raw(options: AppOptions, message: string): Promise<{ status: number; type: string; body: unknown }> {
    const server = serve(app(options), { bodyLimit: 4, gracefulShutdown: false });
    if (!server.listening) await once(server, 'listening');
    const socket = connect((server.address() as AddressInfo).port, '127.0.0.1');
    socket.setEncoding('utf8');
    let text = '';
    socket.on('data', (chunk: string) => (text += chunk));
    socket.write(message);
    await once(socket, 'close');
    await close(server);
    const [head = '', body = ''] = text.split('\r\n\r\n');
    return {
      status: Number(/ (\d{3}) /.exec(head)?.[1]),
      type: /content-type: ([^;\r]+)/i.exec(head)?.[1] ?? '',
      body: JSON.parse(/\{.*\}/s.exec(body)?.[0] ?? 'null') as unknown,
    };
  }
  const BAD_HOST = 'GET / HTTP/1.1\r\nHost: a b\r\n\r\n';
  const TOO_LARGE = 'POST / HTTP/1.1\r\nHost: a\r\nContent-Length: 9\r\n\r\n123456789';

  it('are { code, message } by default', async () => {
    expect(await raw({}, BAD_HOST)).toEqual({
      status: 400,
      type: 'application/json',
      body: { code: 'BAD_REQUEST', message: 'Invalid Host header or request target' },
    });
    expect(await raw({}, TOO_LARGE)).toEqual({ status: 413, type: 'application/json', body: { code: 'PAYLOAD_TOO_LARGE', message: 'Payload Too Large' } });
  });

  it("are problems when the app says errorFormat: 'problem'", async () => {
    expect(await raw({ errorFormat: 'problem' }, BAD_HOST)).toEqual({
      status: 400,
      type: 'application/problem+json',
      body: { status: 400, title: 'Invalid Host header or request target', code: 'BAD_REQUEST' },
    });
    expect(await raw({ errorFormat: 'problem' }, TOO_LARGE)).toEqual({
      status: 413,
      type: 'application/problem+json',
      body: { status: 413, title: 'Payload Too Large', code: 'PAYLOAD_TOO_LARGE' },
    });
  });
});
