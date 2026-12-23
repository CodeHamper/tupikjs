// The same app on every Node driver: `@tupik/node` with one process, `@tupik/node` with `workers`, and `@tupik/uws`.
// Two routes: `GET /json`, and `POST /echo` with a synchronous body schema. These are the req/s published on
// tupik.org and in packages/uws/README.md.
//
// Usage: pnpm build && pnpm bench:drivers
// Env: BENCH_CONNECTIONS (default 64), BENCH_DURATION (s, default 8), BENCH_ROUNDS (default 6), BENCH_WORKERS (cluster
//      workers, default 4), BENCH_CLIENT_THREADS (autocannon threads, default 4).
// Output: table on stdout, JSON at benchmarks/drivers-report.json.
//
// Each server runs in its own process, so it does not share an event loop with the load generator. The order of the
// drivers rotates every round, so drift (thermal, other load) hits all of them. Every driver gets the same client
// threads: with 2 instead of 4, the load generator is what limits `GET /json` on 4 workers.
import { fork } from 'node:child_process';
import cluster from 'node:cluster';
import { once } from 'node:events';
import { writeFileSync } from 'node:fs';
import { cpus, loadavg } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { envNumber, median } from './lib/numbers.mjs';
import { benchmarkEnvironment, formatTupikLine, REPO_ROOT } from './versions.mjs';

const REPORT_PATH = join(dirname(fileURLToPath(import.meta.url)), 'drivers-report.json');
const DRIVERS = ['node', 'workers', 'uws'];
const JSON_HEADERS = { 'content-type': 'application/json' };
const ECHO_BODY = JSON.stringify({ name: 'tupik', qty: 3 });
const ROUTES = [
  { name: 'GET /json', path: '/json', method: 'GET', expected: '{"hello":"world"}' },
  { name: 'POST /echo', path: '/echo', method: 'POST', headers: JSON_HEADERS, body: ECHO_BODY, expected: ECHO_BODY },
];

/** The load of a run, from the `BENCH_*` variables. */
export function readOptions(env) {
  const integer = (name, fallback) => envNumber(env, name, fallback, { integer: true });
  return {
    connections: integer('BENCH_CONNECTIONS', 64),
    duration: integer('BENCH_DURATION', 8),
    rounds: integer('BENCH_ROUNDS', 6),
    workers: integer('BENCH_WORKERS', 4),
    clientThreads: integer('BENCH_CLIENT_THREADS', 4),
  };
}

/**
 * Mean, lowest and highest req/s, and the median of the p50 and p99 of the rounds. A round with a value that is not a
 * measurement is an error: one NaN would spread to the whole summary and reach the JSON report as `null`.
 * @param {readonly { reqPerSec: number, p50: number, p99: number, errors: number, non2xx: number }[]} rounds
 */
export function summarize(rounds) {
  if (rounds.length === 0) throw new Error('no rounds to summarize');
  for (const [index, round] of rounds.entries()) {
    for (const field of ['reqPerSec', 'p50', 'p99', 'errors', 'non2xx']) {
      if (!Number.isFinite(round[field]) || round[field] < 0) throw new Error(`round ${index + 1}: ${field} is not a measurement (${round[field]})`);
    }
  }
  const rps = rounds.map((round) => round.reqPerSec);
  return {
    reqPerSec: Math.round(rps.reduce((sum, value) => sum + value, 0) / rps.length),
    min: Math.round(Math.min(...rps)),
    max: Math.round(Math.max(...rps)),
    p50: median(rounds.map((round) => round.p50)),
    p99: median(rounds.map((round) => round.p99)),
    failed: rounds.reduce((sum, round) => sum + round.errors + round.non2xx, 0),
  };
}

/** The drivers in the order of one round: each round starts one driver later. */
export function roundOrder(names, round) {
  const shift = round % names.length;
  return [...names.slice(shift), ...names.slice(0, shift)];
}

const dist = (name) => import(pathToFileURL(join(REPO_ROOT, 'packages', name, 'dist', 'index.mjs')).href);

async function createBenchApp() {
  const { createApp, createModule } = await dist('core');
  const validate = (value) =>
    typeof value === 'object' && value !== null && typeof value.name === 'string' && typeof value.qty === 'number'
      ? { value }
      : { issues: [{ message: 'invalid item' }] };
  const body = { '~standard': { version: 1, vendor: 'bench', validate } };
  return createApp().register(
    createModule()
      .access('public')
      .get('/json', { handler: (ctx) => ctx.json({ hello: 'world' }) })
      .post('/echo', { schema: { body }, handler: (ctx) => ctx.json(ctx.body) }),
  );
}

/** Boots one driver in this process and answers its port and how to close it. */
async function startServer(driver, workers) {
  const app = await createBenchApp();
  if (driver === 'uws') {
    const { serveUws } = await dist('uws');
    const server = serveUws(app, { port: 0 });
    return { port: server.port, close: async () => server.close() };
  }
  const { serve } = await dist('node');
  if (driver === 'workers') {
    // A cluster worker runs this same file and only listens: the primary owns the handle.
    const server = serve(app, { port: 0, workers });
    if (cluster.isWorker) return undefined;
    return { port: await server.ready, close: () => server.close() };
  }
  const server = serve(app, { port: 0 });
  if (!server.listening) await once(server, 'listening');
  return {
    port: server.address().port,
    close: async () => {
      server.closeAllConnections();
      await new Promise((done) => server.close(done));
    },
  };
}

async function childMain(driver, workers) {
  const server = await startServer(driver, workers);
  if (server === undefined) return;
  const shutdown = () => void server.close().finally(() => process.exit(0));
  process.once('message', shutdown);
  process.once('disconnect', shutdown);
  process.send({ port: server.port });
}

async function withServer(driver, workers, use) {
  const child = fork(fileURLToPath(import.meta.url), ['--server', driver, String(workers)]);
  try {
    const port = await new Promise((ok, fail) => {
      child.once('message', (message) => ok(message.port));
      child.once('error', fail);
      child.once('exit', (code) => fail(new Error(`${driver}: server exited early (code ${code})`)));
    });
    return await use(`http://127.0.0.1:${port}`);
  } finally {
    if (child.exitCode === null && child.signalCode === null) {
      const exited = once(child, 'exit');
      child.send('close');
      const timer = setTimeout(() => child.kill('SIGKILL'), 5000);
      await exited;
      clearTimeout(timer);
    }
  }
}

async function measureRoute(autocannon, origin, route, options) {
  const { method, headers, body } = route;
  const url = origin + route.path;
  const check = await fetch(url, { method, headers, body });
  const text = await check.text();
  if (check.status !== 200 || text !== route.expected) throw new Error(`${route.name}: unexpected ${check.status} ${text}`);
  const load = { url, method, headers, body, connections: options.connections, workers: options.clientThreads };
  await autocannon({ ...load, duration: 1 }); // warmup
  const { requests, latency, errors, non2xx } = await autocannon({ ...load, duration: options.duration });
  return { reqPerSec: requests.average, p50: latency.p50, p99: latency.p99, errors, non2xx };
}

async function main() {
  const options = readOptions(process.env);
  const { default: autocannon } = await import('autocannon');
  const environment = {
    ...benchmarkEnvironment(['@tupik/core', '@tupik/node', '@tupik/uws']),
    cpu: `${cpus()[0]?.model.trim()}, ${cpus().length} threads`,
  };
  const loadBefore = loadavg()[0];
  const samples = Object.fromEntries(DRIVERS.map((driver) => [driver, Object.fromEntries(ROUTES.map((route) => [route.name, []]))]));
  for (let round = 0; round < options.rounds; round++) {
    for (const driver of roundOrder(DRIVERS, round)) {
      await withServer(driver, options.workers, async (origin) => {
        for (const route of ROUTES) {
          const result = await measureRoute(autocannon, origin, route, options);
          samples[driver][route.name].push(result);
          console.error(`round ${round + 1}/${options.rounds} ${driver.padEnd(7)} ${route.name.padEnd(10)} ${Math.round(result.reqPerSec)} req/s`);
        }
      });
    }
  }
  const load = { before: loadBefore, after: loadavg()[0] };

  console.log(formatTupikLine(environment));
  console.log(
    `drivers bench: ${environment.platform} · ${environment.cpu} · autocannon ${options.connections} connections, ${options.duration}s, ${options.rounds} rounds, ${options.clientThreads} client threads · load ${load.before.toFixed(1)} before`,
  );
  const results = {};
  for (const route of ROUTES) {
    console.log(route.name);
    for (const driver of DRIVERS) {
      const summary = summarize(samples[driver][route.name]);
      (results[driver] ??= {})[route.name] = { ...summary, rounds: samples[driver][route.name] };
      const label = driver === 'workers' ? `node, workers: ${options.workers}` : driver;
      console.log(
        `  ${label.padEnd(16)} ${String(summary.reqPerSec).padStart(6)} req/s (${summary.min} to ${summary.max})  p50=${summary.p50}ms p99=${summary.p99}ms failed=${summary.failed}`,
      );
    }
  }
  writeFileSync(REPORT_PATH, `${JSON.stringify({ environment, options, load, results }, null, 2)}\n`);
  console.error(`report: ${REPORT_PATH}`);
}

if (process.argv[1] !== undefined && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  if (process.argv[2] === '--server') await childMain(process.argv[3], Number(process.argv[4]));
  else await main();
}
