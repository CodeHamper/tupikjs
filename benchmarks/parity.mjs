// Runtime parity gate (Phase P): Tupik on Node vs raw `node:http` (and Hono,
// when installed) on the SAME machine. Absolute req/s depends on hardware;
// the ratio does not (much), so CI gates on the ratio.
//
// Usage (from tupik-monorepo/): node benchmarks/parity.mjs
// Env: TUPIK_PARITY_MIN (overrides parity.nodeVsRawMin), TUPIK_PARITY_HONO_MIN
//      (overrides parity.nodeVsHonoMin), PARITY_DURATION (s, default 5),
//      PARITY_CONNECTIONS (default 50).
// Output: table on stdout, JSON at benchmarks/parity-report.json.
// Exit: 1 when a required ratio is below budget, 0 otherwise.
//
// Each server runs in a forked child process so autocannon (parent) and the
// server under test do not share an event loop — otherwise the load generator
// is the bottleneck and every ratio collapses toward 1.
import { once } from 'node:events';
import { createServer } from 'node:http';
import { fork } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { envNumber, positive, readBudgets } from './lib/numbers.mjs';
import { benchmarkEnvironment, formatTupikLine } from './versions.mjs';

const BENCH_DIR = dirname(fileURLToPath(import.meta.url));
const REPORT_PATH = join(BENCH_DIR, 'parity-report.json');

const DEFAULT_PARITY = { nodeVsRawMin: 0.55, nodeVsHonoMin: 0.75, bunVsRawMin: 0.55 };

// ---------------------------------------------------------------- pure helpers

/**
 * Merge budgets.json `parity` with env overrides (env wins). An override that is not a positive number is ignored, so
 * a blank or zero variable cannot turn the gate off; a budget that is not one is an error.
 * @param {object} [budgetsJson] parsed budgets.json
 * @param {Record<string, string | undefined>} [env]
 */
export function resolveBudget(budgetsJson = {}, env = {}) {
  const parity = { ...DEFAULT_PARITY, ...(budgetsJson.parity ?? {}) };
  for (const [name, value] of Object.entries(parity)) {
    if (typeof value !== 'number' || positive(value) === undefined) throw new Error(`budgets.json parity.${name} is not a positive number: ${JSON.stringify(value)}`);
  }
  const min = positive(env.TUPIK_PARITY_MIN);
  const honoMin = positive(env.TUPIK_PARITY_HONO_MIN);
  if (min !== undefined) {
    parity.nodeVsRawMin = min;
    parity.bunVsRawMin = min;
  }
  if (honoMin !== undefined) parity.nodeVsHonoMin = honoMin;
  return parity;
}

function reqPerSec(entry) {
  if (entry == null) return null;
  const v = typeof entry === 'number' ? entry : entry.reqPerSec;
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

/** Requests that errored or did not answer 2xx: a fast error is not throughput. */
function failedRequests(entry) {
  return entry == null || typeof entry === 'number' ? 0 : (entry.errors ?? 0) + (entry.non2xx ?? 0);
}

function ratio(num, den) {
  return num != null && den != null && den > 0 ? num / den : null;
}

/**
 * Compute parity ratios and the pass/fail verdict.
 * @param {{ tupik?: {reqPerSec:number}|number|null, raw?: {reqPerSec:number}|number|null, hono?: {reqPerSec:number}|number|null }} results
 * @param {{ nodeVsRawMin: number, nodeVsHonoMin: number }} budget
 * @returns {{ ratios: { nodeVsRaw: number|null, nodeVsHono: number|null }, checks: Array<{ name: string, ratio: number|null, min: number, required: boolean, pass: boolean|null }>, pass: boolean }}
 *
 * `tupik` vs `raw` is always required (missing data fails). `hono` is only
 * checked when present; an absent Hono is excluded from the verdict. A check
 * fails when either of its servers has failed requests.
 */
export function computeRatios(results, budget) {
  const tupik = reqPerSec(results.tupik);
  const raw = reqPerSec(results.raw);
  const hono = reqPerSec(results.hono);
  const nodeVsRaw = ratio(tupik, raw);
  const nodeVsHono = ratio(tupik, hono);
  const clean = (baseline) => failedRequests(results.tupik) === 0 && failedRequests(baseline) === 0;
  const checks = [
    { name: 'nodeVsRaw', ratio: nodeVsRaw, min: budget.nodeVsRawMin, required: true, pass: nodeVsRaw != null && nodeVsRaw >= budget.nodeVsRawMin && clean(results.raw) },
  ];
  if (hono != null) {
    checks.push({ name: 'nodeVsHono', ratio: nodeVsHono, min: budget.nodeVsHonoMin, required: true, pass: nodeVsHono != null && nodeVsHono >= budget.nodeVsHonoMin && clean(results.hono) });
  } else {
    checks.push({ name: 'nodeVsHono', ratio: null, min: budget.nodeVsHonoMin, required: false, pass: null });
  }
  const pass = checks.every((c) => !c.required || c.pass === true);
  return { ratios: { nodeVsRaw, nodeVsHono }, checks, pass };
}

/**
 * Render rows as a fixed-width text table.
 * @param {Array<{ name: string, reqPerSec: number|null, p99: number|null, ratio: number|null }>} rows
 */
export function formatParityTable(rows) {
  const header = ['name', 'req/s', 'p99 (ms)', 'ratio vs raw'];
  const body = rows.map((r) => [
    r.name,
    r.reqPerSec == null ? '—' : Math.round(r.reqPerSec).toLocaleString('en-US'),
    r.p99 == null ? '—' : String(r.p99),
    r.ratio == null ? '—' : r.ratio.toFixed(3),
  ]);
  const widths = header.map((h, i) => Math.max(h.length, ...body.map((b) => b[i].length)));
  const line = (cells) => cells.map((c, i) => (i === 0 ? c.padEnd(widths[i]) : c.padStart(widths[i]))).join(' | ');
  const sep = widths.map((w) => '-'.repeat(w)).join('-|-');
  return [line(header), sep, ...body.map(line)].join('\n');
}

// ---------------------------------------------------------------- servers

async function closeNodeServer(server) {
  server.closeAllConnections?.();
  await new Promise((done) => server.close(() => done()));
}

const PAYLOAD = { ok: true };

const servers = {
  async tupik() {
    const [{ createApp, createModule }, { serve }] = await Promise.all([import('@tupik/core'), import('@tupik/node')]);
    const app = createApp().register(createModule().access('public').get('/', { handler: (ctx) => ctx.json(PAYLOAD) }));
    const server = serve(app, { port: 0, hostname: '127.0.0.1' });
    if (!server.listening) await once(server, 'listening');
    return { port: server.address().port, close: () => closeNodeServer(server) };
  },
  async raw() {
    const server = createServer((req, res) => {
      if (req.method === 'GET' && (req.url === '/' || req.url?.startsWith('/?'))) {
        const body = JSON.stringify(PAYLOAD);
        res.writeHead(200, { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body) });
        res.end(body);
        return;
      }
      res.writeHead(404, { 'content-type': 'application/json' });
      res.end('{"error":"not found"}');
    });
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    return { port: server.address().port, close: () => closeNodeServer(server) };
  },
  async hono() {
    const [{ Hono }, { serve }] = await Promise.all([import('hono'), import('@hono/node-server')]);
    const app = new Hono().get('/', (c) => c.json(PAYLOAD));
    const server = serve({ fetch: app.fetch, port: 0, hostname: '127.0.0.1' });
    if (!server.listening) await once(server, 'listening');
    return { port: server.address().port, close: () => closeNodeServer(server) };
  },
};

async function isResolvable(spec) {
  try {
    await import(spec);
    return true;
  } catch {
    return false;
  }
}

// Child: boot one server, report port over IPC, close on 'close'.
async function childMain(name) {
  const start = servers[name];
  if (!start) throw new Error(`unknown server ${name}`);
  const handle = await start();
  let closing = false;
  const shutdown = async () => {
    if (closing) return;
    closing = true;
    try {
      await handle.close();
    } finally {
      process.exit(0);
    }
  };
  process.on('message', (msg) => {
    if (msg === 'close') void shutdown();
  });
  process.on('disconnect', () => void shutdown());
  process.send({ type: 'ready', port: handle.port });
}

function spawnServer(name) {
  const child = fork(fileURLToPath(import.meta.url), ['--server', name], { stdio: ['ignore', 'inherit', 'inherit', 'ipc'] });
  const ready = new Promise((ok, fail) => {
    child.once('message', (m) => (m?.type === 'ready' ? ok(m) : fail(new Error('bad message from server child'))));
    child.once('exit', (code) => fail(new Error(`server ${name} exited early (code ${code})`)));
    child.once('error', fail);
  });
  const close = async () => {
    if (child.exitCode !== null || child.signalCode !== null) return;
    const exited = once(child, 'exit');
    try {
      child.send('close');
    } catch {
      child.kill('SIGKILL');
    }
    const timer = setTimeout(() => child.kill('SIGKILL'), 5000);
    await exited;
    clearTimeout(timer);
  };
  return { ready, close };
}

function runAutocannon(autocannon, opts) {
  return new Promise((ok, fail) => {
    autocannon(opts, (err, result) => (err ? fail(err) : ok(result)));
  });
}

async function measure(autocannon, name, { connections, duration }) {
  const proc = spawnServer(name);
  try {
    const { port } = await proc.ready;
    const url = `http://127.0.0.1:${port}/`;
    const check = await fetch(url);
    const text = await check.text();
    if (check.status !== 200 || text !== JSON.stringify(PAYLOAD)) {
      throw new Error(`${name}: unexpected response ${check.status} ${text}`);
    }
    // short warmup so JIT state is comparable across servers
    await runAutocannon(autocannon, { url, connections, duration: 1 });
    const r = await runAutocannon(autocannon, { url, connections, duration });
    return {
      reqPerSec: r.requests.average,
      p50: r.latency.p50,
      p99: r.latency.p99,
      errors: r.errors,
      non2xx: r.non2xx,
      totalRequests: r.requests.total,
    };
  } finally {
    await proc.close();
  }
}

async function main() {
  let autocannon;
  try {
    autocannon = (await import('autocannon')).default;
  } catch {
    console.log('skipped: autocannon not available');
    return 0;
  }

  const budget = resolveBudget(readBudgets(), process.env);
  const connections = envNumber(process.env, 'PARITY_CONNECTIONS', 50, { integer: true });
  const duration = envNumber(process.env, 'PARITY_DURATION', 5);

  const honoAvailable = (await isResolvable('hono')) && (await isResolvable('@hono/node-server'));
  const names = ['raw', 'tupik', ...(honoAvailable ? ['hono'] : [])];

  const node = {};
  for (const name of names) {
    console.error(`measuring ${name} (${connections} conns, ${duration}s) ...`);
    node[name] = await measure(autocannon, name, { connections, duration });
  }
  if (!honoAvailable) console.log('hono: not installed, skipped');

  const { ratios, checks, pass } = computeRatios(node, budget);
  const rawRps = node.raw?.reqPerSec ?? null;
  const rows = names.map((n) => ({ name: n, reqPerSec: node[n].reqPerSec, p99: node[n].p99, ratio: ratio(node[n].reqPerSec, rawRps) }));

  const { tupik, commit } = benchmarkEnvironment(['@tupik/core', '@tupik/node']);
  console.log(formatTupikLine({ tupik, commit, node: process.version }));
  console.log(`Node ${process.version} · autocannon ${connections} conns, ${duration}s · GET / → {"ok":true}`);
  console.log(formatParityTable(rows));
  for (const name of names) {
    const failed = failedRequests(node[name]);
    if (failed > 0) console.log(`${name}: ${failed} failed requests`);
  }
  console.log('');
  for (const c of checks) {
    if (!c.required) {
      console.log(`${c.name}: skipped`);
      continue;
    }
    console.log(`${c.name}: ${c.ratio == null ? '—' : c.ratio.toFixed(3)} (min ${c.min}) → ${c.pass ? 'PASS' : 'FAIL'}`);
  }
  console.log(`parity: ${pass ? 'PASS' : 'FAIL'}`);

  const report = {
    generatedAt: new Date().toISOString(),
    env: { node: process.version, tupik, commit, connections, duration },
    node,
    ratios,
    checks,
    budget,
    pass,
  };
  writeFileSync(REPORT_PATH, `${JSON.stringify(report, null, 2)}\n`);
  console.error(`report: ${REPORT_PATH}`);
  return pass ? 0 : 1;
}

const isScript = process.argv[1] !== undefined && pathToFileURL(resolve(process.argv[1])).href === import.meta.url;

if (isScript) {
  const serverIdx = process.argv.indexOf('--server');
  if (serverIdx !== -1) {
    childMain(process.argv[serverIdx + 1]).catch((err) => {
      console.error(err);
      process.exit(1);
    });
  } else {
    main().then(
      (code) => {
        process.exitCode = code;
      },
      (err) => {
        console.error(err);
        process.exitCode = 1;
      },
    );
  }
}
