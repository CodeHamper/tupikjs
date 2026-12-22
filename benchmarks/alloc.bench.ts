/**
 * Steady-state allocation of the router hot path.
 *
 * The parent process re-spawns itself as a child with
 * `--expose-gc --trace-gc --{min,max}-semi-space-size=128` (so `gc()` is available,
 * V8 prints one line per collection, and a ~200k-op run of the allocating
 * `match()` fits in the young generation without a scavenge, keeping the
 * heap delta meaningful). The child, per scenario:
 *
 *   1. warms up (JIT + route cache filled), then `gc()` twice;
 *   2. samples `process.memoryUsage().heapUsed`, runs N lookups, samples again;
 *   3. counts GCs during step 2 twice: with a `PerformanceObserver('gc')`
 *      (in-process, exact window) and by bracketing the window with markers
 *      in the `--trace-gc` output (parsed by the parent).
 *
 * bytes/op = (heapUsed after − heapUsed before) / N. It is only exact when no
 * GC ran inside the window; if one did, the delta is a lower bound and is
 * flagged as such. heapUsed has page/bookkeeping noise of a few KiB, so values
 * below ~0.05 B/op at N=200k are indistinguishable from zero.
 */
import { spawnSync } from 'node:child_process';
import { PerformanceObserver } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';
import { RadixRouter } from '@tupik/core';
import { tupikLine } from './versions.mjs';

const N = Number(process.env.ALLOC_N ?? 200_000);
const WARMUP = 50_000;
const CHILD_FLAG = 'TUPIK_ALLOC_CHILD';

interface ScenarioResult {
  name: string;
  bytes: number;
  bytesPerOp: number;
  gcs: number;
  sink: number;
}

async function runChild(): Promise<void> {
  const gc = (globalThis as { gc?: () => void }).gc;
  if (gc === undefined) throw new Error('child must run with --expose-gc');

  const router = new RadixRouter<string>();
  router.insert('GET', '/', 'root');
  router.insert('GET', '/users', 'users');
  router.insert('GET', '/users/me', 'me');
  router.insert('GET', '/users/:id', 'user');
  router.insert('GET', '/orgs/:org/repos/:repo', 'repo');
  router.insert('GET', '/files/*', 'files');

  const paths = ['/users', '/users/me', '/', '/users/42', '/orgs/a/repos/b', '/files/x/y/z', '/missing'] as const;
  const len = paths.length;
  const state = router.createState();

  let gcCount = 0;
  const observer = new PerformanceObserver((list) => {
    gcCount += list.getEntries().length;
  });
  observer.observe({ entryTypes: ['gc'] });

  const scenarios: Record<string, (n: number) => number> = {
    matchInto: (n) => {
      let sink = 0;
      for (let i = 0; i < n; i++) {
        if (router.matchInto('GET', paths[i % len] as string, state)) sink += state.count;
      }
      return sink;
    },
    // Reading `state.value` is free; `state.params()` allocates a fresh record
    // by design (the engine copies params out), so it is measured separately.
    'matchInto+params()': (n) => {
      let sink = 0;
      for (let i = 0; i < n; i++) {
        if (router.matchInto('GET', paths[i % len] as string, state)) sink += Object.keys(state.params()).length;
      }
      return sink;
    },
    match: (n) => {
      let sink = 0;
      for (let i = 0; i < n; i++) {
        const result = router.match('GET', paths[i % len] as string);
        if (result !== null) sink += result.value.length;
      }
      return sink;
    },
  };

  const results: ScenarioResult[] = [];
  for (const [name, run] of Object.entries(scenarios)) {
    run(WARMUP);
    gc();
    gc();
    // PerformanceObserver delivers 'gc' entries asynchronously: let the forced
    // collections above be delivered before resetting the counter.
    await new Promise((resolve) => setTimeout(resolve, 10));
    gcCount = 0;
    process.stdout.write(`@@BEGIN ${name}\n`);
    const before = process.memoryUsage().heapUsed;
    const sink = run(N);
    const after = process.memoryUsage().heapUsed;
    process.stdout.write(`@@END ${name}\n`);
    await new Promise((resolve) => setTimeout(resolve, 10));
    const gcs = gcCount;
    results.push({ name, bytes: after - before, bytesPerOp: (after - before) / N, gcs, sink });
  }
  observer.disconnect();
  process.stdout.write('@@RESULT ' + JSON.stringify(results) + '\n');
}

function runParent(): void {
  const script = fileURLToPath(import.meta.url);
  const child = spawnSync(
    process.execPath,
    ['--expose-gc', '--trace-gc', '--min-semi-space-size=128', '--max-semi-space-size=128', '--import', 'tsx', script],
    { env: { ...process.env, [CHILD_FLAG]: '1' }, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
  );
  if (child.status !== 0) {
    process.stderr.write(child.stderr);
    throw new Error('alloc child failed with status ' + String(child.status));
  }

  const lines = child.stdout.split('\n');
  const resultLine = lines.find((line) => line.startsWith('@@RESULT '));
  if (resultLine === undefined) throw new Error('alloc child printed no result');
  const results = JSON.parse(resultLine.slice('@@RESULT '.length)) as ScenarioResult[];

  // --trace-gc lines look like "[pid:0x...]  123 ms: Scavenge ..." / "Mark-Compact".
  const isGcLine = (line: string): boolean => /\bms: (?:Scavenge|Mark-Compact|Minor Mark-Sweep|Mark-Sweep)/.test(line);
  const traced = new Map<string, number>();
  let current: string | undefined;
  for (const line of lines) {
    if (line.startsWith('@@BEGIN ')) current = line.slice(8);
    else if (line.startsWith('@@END ')) current = undefined;
    else if (current !== undefined && isGcLine(line)) traced.set(current, (traced.get(current) ?? 0) + 1);
  }
  const totalTraced = lines.filter(isGcLine).length;

  console.log(tupikLine(['@tupik/core']));
  console.log(`alloc bench: N=${N} lookups per scenario, warmup=${WARMUP}, node=${process.version}`);
  console.log('  child flags: --expose-gc --trace-gc --min-semi-space-size=128 --max-semi-space-size=128');
  for (const r of results) {
    const exact = r.gcs === 0 && (traced.get(r.name) ?? 0) === 0;
    console.log(
      `  ${r.name.padEnd(20)} ${r.bytesPerOp.toFixed(3).padStart(9)} B/op  (Δheap=${r.bytes} B)  ` +
        `GCs in window: observer=${r.gcs} trace-gc=${traced.get(r.name) ?? 0}${exact ? '' : '  [GC ran: Δheap is a lower bound]'}`,
    );
  }
  console.log(`  trace-gc lines in whole child run (incl. warmup and forced gc()): ${totalTraced}`);
}

if (process.env[CHILD_FLAG] === '1') await runChild();
else runParent();
