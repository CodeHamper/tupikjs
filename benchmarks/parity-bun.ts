// Bun runtime parity gate (Phase P, child-process servers since Phase Q):
// Tupik via `serveBun` vs raw `Bun.serve`.
// Bun-only: `bun run benchmarks/parity-bun.ts` (needs `pnpm build` first —
// the Tupik server imports the built dist of @tupik/core and @tupik/bun).
//
// Each server runs in its own child process (`Bun.spawn` of a small generated
// script that listens on the port given in argv and prints `READY`), so the
// server no longer shares an event loop with the load generator. Both servers
// use an identical child harness. Load comes from the parent: C concurrent
// workers each issuing `fetch` in a loop until N total requests are done (no
// external deps). The client is a single-process event loop, so absolute req/s
// is bounded by the client; the ratio is what is gated.
//
// Env: TUPIK_PARITY_MIN (overrides parity.bunVsRawMin), PARITY_BUN_REQUESTS
//      (N, default 50000), PARITY_BUN_CONCURRENCY (C, default 50).
// Exit: 1 when tupik_bun / bun_raw < bunVsRawMin (or on errors), 0 otherwise.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { tupikLine } from './versions.mjs';

interface ChildProcessLike {
  readonly stdout: ReadableStream<Uint8Array>;
  readonly exited: Promise<number>;
  kill(signal?: number | string): void;
}
interface BunGlobal {
  spawn(cmd: string[], options: { stdout: 'pipe'; stderr: 'inherit'; stdin: 'ignore' }): ChildProcessLike;
  readonly version: string;
}

const bun = (globalThis as { Bun?: BunGlobal }).Bun;
if (bun === undefined) {
  console.error('parity-bun.ts must run under Bun (bun run benchmarks/parity-bun.ts)');
  process.exit(2);
}

const PAYLOAD_TEXT = JSON.stringify({ ok: true });
const TOTAL = Number(process.env.PARITY_BUN_REQUESTS ?? 50_000);
const CONCURRENCY = Number(process.env.PARITY_BUN_CONCURRENCY ?? 50);
const WARMUP = Math.min(5_000, Math.max(500, Math.floor(TOTAL / 10)));
const READY_TIMEOUT_MS = 10_000;

const coreUrl = new URL('../packages/core/dist/index.mjs', import.meta.url).href;
const bunUrl = new URL('../packages/bun/dist/index.mjs', import.meta.url).href;

/** Identical harness for both servers; only the `start` body differs. */
function serverScript(start: string): string {
  return [
    'const port = Number(process.argv[2]);',
    start,
    "process.stdout.write('READY\\n');",
    "process.on('SIGTERM', () => process.exit(0));",
    '',
  ].join('\n');
}

const SCRIPTS = {
  bun_raw: serverScript(
    "Bun.serve({ port, hostname: '127.0.0.1', fetch: () => Response.json({ ok: true }) });",
  ),
  tupik_bun: serverScript(
    [
      `const { createApp, createModule } = await import(${JSON.stringify(coreUrl)});`,
      `const { serveBun } = await import(${JSON.stringify(bunUrl)});`,
      "const app = createApp().register(createModule().access('public').get('/', { handler: (ctx) => ctx.json({ ok: true }) }));",
      "serveBun(app, { port, hostname: '127.0.0.1' });",
    ].join('\n'),
  ),
} as const;

function loadBudget(): number {
  const env = process.env.TUPIK_PARITY_MIN;
  if (env !== undefined && env !== '' && Number.isFinite(Number(env))) return Number(env);
  try {
    const json = JSON.parse(readFileSync(new URL('./budgets.json', import.meta.url), 'utf8')) as {
      parity?: { bunVsRawMin?: number };
    };
    return json.parity?.bunVsRawMin ?? 0.55;
  } catch {
    return 0.55;
  }
}

/** Asks the OS for a free port (the child binds it right after). */
function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      const port = typeof address === 'object' && address !== null ? address.port : 0;
      server.close(() => resolve(port));
    });
  });
}

async function waitForReady(child: ChildProcessLike): Promise<void> {
  const reader = child.stdout.getReader();
  const decoder = new TextDecoder();
  let seen = '';
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`server not READY after ${READY_TIMEOUT_MS} ms`)), READY_TIMEOUT_MS);
  });
  const exited = child.exited.then((code) => {
    throw new Error(`server exited (code ${code}) before READY`);
  });
  const ready = (async () => {
    while (!seen.includes('READY')) {
      const { done, value } = await reader.read();
      if (done) throw new Error('server stdout closed before READY');
      seen += decoder.decode(value, { stream: true });
    }
  })();
  try {
    await Promise.race([ready, timeout, exited]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
    reader.releaseLock();
  }
}

async function drive(url: string, total: number, concurrency: number): Promise<{ reqPerSec: number; errors: number; ms: number }> {
  let issued = 0;
  let errors = 0;
  const worker = async (): Promise<void> => {
    while (issued < total) {
      issued++;
      try {
        const res = await fetch(url);
        const body = await res.text();
        if (res.status !== 200 || body !== PAYLOAD_TEXT) errors++;
      } catch {
        errors++;
      }
    }
  };
  const t0 = performance.now();
  await Promise.all(Array.from({ length: concurrency }, worker));
  const ms = performance.now() - t0;
  return { reqPerSec: (total / ms) * 1000, errors, ms };
}

async function measure(name: keyof typeof SCRIPTS, dir: string) {
  const file = join(dir, `${name}.mjs`);
  writeFileSync(file, SCRIPTS[name]);
  const port = await freePort();
  const child = bun!.spawn([process.execPath, 'run', file, String(port)], {
    stdout: 'pipe',
    stderr: 'inherit',
    stdin: 'ignore',
  });
  try {
    await waitForReady(child);
    const url = `http://127.0.0.1:${port}/`;
    await drive(url, WARMUP, CONCURRENCY);
    const r = await drive(url, TOTAL, CONCURRENCY);
    console.error(`  ${name}: ${Math.round(r.reqPerSec)} req/s (${TOTAL} req, ${r.ms.toFixed(0)} ms, errors ${r.errors})`);
    return r;
  } finally {
    child.kill();
    await child.exited;
  }
}

const budget = loadBudget();
const dir = mkdtempSync(join(tmpdir(), 'tupik-parity-bun-'));
let exitCode = 0;
try {
  const raw = await measure('bun_raw', dir);
  const tupik = await measure('tupik_bun', dir);
  const ratio = raw.reqPerSec > 0 ? tupik.reqPerSec / raw.reqPerSec : 0;
  const errors = raw.errors + tupik.errors;
  const pass = ratio >= budget && errors === 0;

  console.log(tupikLine(['@tupik/core', '@tupik/bun']));
  console.log(`Bun ${bun.version} · server in child process, ${TOTAL} req, ${CONCURRENCY} workers · GET / → ${PAYLOAD_TEXT}`);
  console.log('note: the load client is a single-process event loop (one core); absolute req/s is client-bound, the ratio is gated.');
  console.log('name      |   req/s | ratio vs raw');
  console.log('----------|---------|-------------');
  console.log(`bun_raw   | ${String(Math.round(raw.reqPerSec)).padStart(7)} |        1.000`);
  console.log(`tupik_bun | ${String(Math.round(tupik.reqPerSec)).padStart(7)} | ${ratio.toFixed(3).padStart(12)}`);
  console.log('');
  console.log(`bunVsRaw: ${ratio.toFixed(3)} (min ${budget}) → ${pass ? 'PASS' : 'FAIL'}${errors > 0 ? ` (errors: ${errors})` : ''}`);
  exitCode = pass ? 0 : 1;
} catch (err) {
  console.error(err);
  exitCode = 1;
} finally {
  rmSync(dir, { recursive: true, force: true });
}
process.exit(exitCode);
