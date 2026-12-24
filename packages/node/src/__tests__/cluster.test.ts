import { spawn } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { createRequire } from 'node:module';
import { connect } from 'node:net';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import { reusePortSupported } from '../server.js';
import { respawnDelay, workerCount } from '../cluster.js';

const fixture = fileURLToPath(new URL('./fixtures/cluster-app.ts', import.meta.url));
const tsx = pathToFileURL(createRequire(import.meta.url).resolve('tsx/esm')).href;

async function start(env: Record<string, string>): Promise<{ child: ChildProcess; base: string }> {
  const child = spawn(process.execPath, ['--import', tsx, fixture], {
    env: { ...process.env, ...env },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  let out = '';
  child.stdout?.setEncoding('utf8');
  const port = await new Promise<string>((resolve, reject) => {
    child.stdout?.on('data', (chunk: string) => {
      out += chunk;
      const match = /READY (\d+)/.exec(out);
      if (match?.[1] !== undefined) resolve(match[1]);
    });
    child.once('exit', (code) => reject(new Error('cluster exited early: ' + String(code))));
  });
  return { child, base: 'http://127.0.0.1:' + port };
}

/** Distinct worker pids answering `requests` fresh connections. */
async function pids(base: string, requests: number): Promise<Set<number>> {
  const seen = new Set<number>();
  for (let index = 0; index < requests; index += 1) {
    const response = await fetch(base + '/pid', { headers: { connection: 'close' } });
    seen.add(((await response.json()) as { pid: number }).pid);
  }
  return seen;
}

describe.each([
  ['reusePort', '1'],
  ['shared socket', '0'],
])('serve({ workers: 2 }) with %s', (_label, reuse) => {
  it.skipIf(reuse === '1' && !reusePortSupported())(
    'answers from two worker processes and shuts down gracefully on SIGTERM',
    async () => {
      const { child, base } = await start({ WORKERS: '2', REUSE_PORT: reuse });
      try {
        const seen = await pids(base, 40);
        expect(seen.size).toBe(2);
        expect(seen.has(child.pid ?? -1)).toBe(false);

        // In-flight request survives the shutdown signal.
        const slow = fetch(base + '/slow').then(async (response) => response.json());
        await new Promise((resolve) => setTimeout(resolve, 50));
        const exited = once(child, 'exit');
        child.kill('SIGTERM');
        expect(await slow).toEqual({ slow: true });
        const [code] = (await exited) as [number | null];
        expect(code).toBe(0);
        await expect(fetch(base + '/pid')).rejects.toThrow();
      } finally {
        if (child.exitCode === null) child.kill('SIGKILL');
      }
    },
    20_000,
  );

  it.skipIf(reuse === '1' && !reusePortSupported())(
    'answers 503 with return503OnClosing once the primary disconnects the worker',
    async () => {
      const { child, base } = await start({ WORKERS: '1', REUSE_PORT: reuse, RETURN_503: '1' });
      try {
        const closing = new Promise<void>((resolve) => {
          let out = '';
          child.stdout?.on('data', (chunk: string) => {
            out += chunk;
            if (out.includes('CLOSING ')) resolve();
          });
        });
        // Accepted before the `fetch` below, whose answer proves that the only worker owns it.
        const socket = connect(Number(new URL(base).port), '127.0.0.1');
        let text = '';
        socket.setEncoding('latin1').on('data', (chunk: string) => (text += chunk));
        const closed = once(socket, 'close');
        await once(socket, 'connect');
        await pids(base, 1);
        const exited = once(child, 'exit');
        child.kill('SIGTERM');
        await closing;
        socket.write('GET /pid HTTP/1.1\r\nHost: a\r\n\r\n');
        await closed;
        expect(text).toMatch(/^HTTP\/1\.1 503 /);
        expect(text).toMatch(/connection: close/i);
        expect(text).not.toContain('"pid"');
        expect(((await exited) as [number | null])[0]).toBe(0);
      } finally {
        if (child.exitCode === null) child.kill('SIGKILL');
      }
    },
    20_000,
  );
});

describe('serve({ workers }) supervision', () => {
  it('replaces a worker that crashes', async () => {
    const { child, base } = await start({ WORKERS: '2' });
    try {
      const before = await pids(base, 20);
      const [victim] = [...before];
      if (victim === undefined) throw new Error('no worker answered');
      process.kill(victim, 'SIGKILL');
      let after = new Set<number>();
      for (let attempt = 0; attempt < 50 && (after.size < 2 || after.has(victim)); attempt += 1) {
        await new Promise((resolve) => setTimeout(resolve, 100));
        after = await pids(base, 10).catch(() => new Set<number>());
      }
      expect(after.size).toBe(2);
      expect(after.has(victim)).toBe(false);
    } finally {
      child.kill('SIGTERM');
      await once(child, 'exit');
    }
  }, 20_000);
});

describe('cluster helpers', () => {
  it('detects reusePort support by platform and Node version', () => {
    expect(reusePortSupported('linux', '22.12.0')).toBe(true);
    expect(reusePortSupported('linux', '22.11.0')).toBe(false);
    expect(reusePortSupported('linux', '23.1.0')).toBe(true);
    expect(reusePortSupported('linux', '24.0.0')).toBe(true);
    expect(reusePortSupported('linux', '20.19.0')).toBe(false);
    expect(reusePortSupported('darwin', '24.0.0')).toBe(false);
  });

  it('backs off respawns: doubling from 100 ms and capped at 5 s', () => {
    expect(respawnDelay(1)).toBe(100);
    expect(respawnDelay(2)).toBe(200);
    expect(respawnDelay(5)).toBe(1600);
    expect(respawnDelay(20)).toBe(5000);
    expect(respawnDelay(0)).toBe(100);
  });

  it('resolves worker counts', () => {
    expect(workerCount(3)).toBe(3);
    expect(workerCount('auto')).toBeGreaterThanOrEqual(1);
    expect(() => workerCount(0)).toThrow(RangeError);
  });
});
