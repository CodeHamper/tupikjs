/**
 * CI regression gate for `RadixRouter.match()` (allocating path) latency.
 *
 * Same route table and scenarios as `match.bench.ts`. Each scenario is sampled
 * SAMPLES times and the best (minimum) ns/op is kept: scheduler/CPU noise on
 * shared runners only ever adds time, while a real regression raises the
 * minimum too. The gate fails with exit code 1 when the worst
 * static/parametric/wildcard best-of-SAMPLES exceeds the limit on ATTEMPTS
 * consecutive passes (one re-measure absorbs a transient contention burst).
 * Override the limit with `TUPIK_BENCH_MAX_NS` (default: router.matchP99MaxNs of
 * budgets.json).
 *
 * Usage: `pnpm bench:ci` (requires `@tupik/core` to be built).
 */
import { performance } from 'node:perf_hooks';
import { RadixRouter } from '@tupik/core';
import { positive, readBudgets } from './lib/numbers.mjs';
import { benchmarkEnvironment, formatTupikLine } from './versions.mjs';

const rawLimit = process.env['TUPIK_BENCH_MAX_NS'];
const limit = positive(rawLimit === undefined || rawLimit === '' ? readBudgets().router?.matchP99MaxNs : rawLimit);
if (limit === undefined) {
  console.error(`invalid limit: TUPIK_BENCH_MAX_NS=${String(rawLimit)}, or router.matchP99MaxNs of budgets.json`);
  process.exit(2);
}
const MAX_NS: number = limit;

const router = new RadixRouter<string>();
router.insert('GET', '/', 'root');
router.insert('GET', '/users', 'users');
router.insert('GET', '/users/me', 'me');
router.insert('GET', '/users/:id', 'user');
router.insert('GET', '/orgs/:org/repos/:repo', 'repo');
router.insert('GET', '/files/*', 'files');

/** Gated scenarios: every path must resolve to a route. */
const gated: Record<string, readonly string[]> = {
  static: ['/users', '/users/me', '/'],
  parametric: ['/users/42', '/orgs/a/repos/b'],
  wildcard: ['/files/x/y/z'],
};
/** Reported only: a miss is not a route latency. */
const informational: Record<string, readonly string[]> = { miss: ['/missing'] };

const N = 1_000_000;
const WARMUP = 200_000;
const SAMPLES = 5;
const ATTEMPTS = 2;
let sink = 0;

function run(paths: readonly string[], n: number): number {
  const len = paths.length;
  const start = performance.now();
  for (let i = 0; i < n; i++) {
    const r = router.match('GET', paths[i % len] as string);
    if (r !== null) sink += r.value.length;
  }
  return ((performance.now() - start) * 1e6) / n;
}

function measure(paths: readonly string[], mustMatch: boolean): { best: number; samples: number[] } {
  for (const p of paths) {
    if (mustMatch && router.match('GET', p) === null) {
      throw new Error(`bench route table broken: ${p} did not match`);
    }
  }
  run(paths, WARMUP);
  const samples: number[] = [];
  for (let s = 0; s < SAMPLES; s++) samples.push(run(paths, N));
  return { best: Math.min(...samples), samples };
}

const fmt = (ns: number): string => ns.toFixed(1);

const environment = benchmarkEnvironment(['@tupik/core']);
console.log(formatTupikLine(environment));
console.log(
  `router CI gate: @tupik/core=${environment.tupik['@tupik/core']} commit=${environment.commit} node=${environment.node} iterations=${N}x${SAMPLES} per scenario, limit=${MAX_NS}ns/op (best of ${SAMPLES})`,
);
/** One full pass over the gated scenarios; returns the worst best-of-SAMPLES. */
function gatePass(attempt: number): { worst: number; worstName: string } {
  console.log(`attempt ${attempt}/${ATTEMPTS}`);
  let worst = 0;
  let worstName = '';
  for (const [name, paths] of Object.entries(gated)) {
    const m = measure(paths, true);
    if (m.best > worst) {
      worst = m.best;
      worstName = name;
    }
    console.log(`  ${name.padEnd(10)} match best=${fmt(m.best)}ns/op  samples=[${m.samples.map(fmt).join(', ')}]`);
  }
  for (const [name, paths] of Object.entries(informational)) {
    const m = measure(paths, false);
    console.log(`  ${name.padEnd(10)} match best=${fmt(m.best)}ns/op  (informational, not gated)`);
  }
  console.log(`  worst match()=${fmt(worst)}ns/op (${worstName})`);
  return { worst, worstName };
}

// A transient burst of runner contention can push one pass over the limit; a
// real regression exceeds it on every pass. Fail only if all ATTEMPTS exceed.
let pass = false;
let last = { worst: 0, worstName: '' };
for (let attempt = 1; attempt <= ATTEMPTS && !pass; attempt++) {
  last = gatePass(attempt);
  pass = last.worst <= MAX_NS;
}
console.log(
  `worst match()=${fmt(last.worst)}ns/op (${last.worstName}) -> ${pass ? 'PASS' : 'FAIL'} (limit ${MAX_NS}ns)`,
);
if (sink === -1) console.log(sink);
process.exit(pass ? 0 : 1);
