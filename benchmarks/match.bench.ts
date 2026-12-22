/** Router hot path: `match()` (allocating convenience) vs `matchInto()` (reusable state), in ns/op. */
import { performance } from 'node:perf_hooks';
import { RadixRouter } from '@tupik/core';
import { tupikLine } from './versions.mjs';

const router = new RadixRouter<string>();
router.insert('GET', '/', 'root');
router.insert('GET', '/users', 'users');
router.insert('GET', '/users/me', 'me');
router.insert('GET', '/users/:id', 'user');
router.insert('GET', '/orgs/:org/repos/:repo', 'repo');
router.insert('GET', '/files/*', 'files');

const scenarios: Record<string, readonly string[]> = {
  static: ['/users', '/users/me', '/'],
  parametric: ['/users/42', '/orgs/a/repos/b'],
  wildcard: ['/files/x/y/z'],
  miss: ['/missing'],
};

const N = 2_000_000;
const WARMUP = 200_000;
const state = router.createState();
let sink = 0;

function runMatch(paths: readonly string[], n: number): number {
  const len = paths.length;
  const start = performance.now();
  for (let i = 0; i < n; i++) {
    const r = router.match('GET', paths[i % len] as string);
    if (r !== null) sink += r.value.length;
  }
  return performance.now() - start;
}

function runMatchInto(paths: readonly string[], n: number): number {
  const len = paths.length;
  const start = performance.now();
  for (let i = 0; i < n; i++) {
    if (router.matchInto('GET', paths[i % len] as string, state)) sink += state.count;
  }
  return performance.now() - start;
}

const ns = (ms: number): string => ((ms * 1e6) / N).toFixed(1);
const TARGET = 150;
let worst = 0;

console.log(tupikLine(['@tupik/core']));
console.log(`match bench: iterations=${N} per scenario (target <${TARGET}ns/op)`);
for (const [name, paths] of Object.entries(scenarios)) {
  runMatch(paths, WARMUP);
  runMatchInto(paths, WARMUP);
  const m = (runMatch(paths, N) * 1e6) / N;
  const mi = (runMatchInto(paths, N) * 1e6) / N;
  if (name !== 'miss') worst = Math.max(worst, m);
  console.log(`  ${name.padEnd(10)} match=${m.toFixed(1)}ns/op  matchInto=${mi.toFixed(1)}ns/op`);
}
const all = Object.values(scenarios).flat();
const mixed = runMatch(all, N);
const mixedInto = runMatchInto(all, N);
console.log(`  ${'mixed'.padEnd(10)} match=${ns(mixed)}ns/op  matchInto=${ns(mixedInto)}ns/op`);
console.log(`worst static/param match=${worst.toFixed(1)}ns/op -> ${worst < TARGET ? 'PASS' : 'FAIL'} (<${TARGET}ns)`);
if (sink === -1) console.log(sink);
