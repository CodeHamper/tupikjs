/** Step 10 router benchmark: measures `RadixRouter.match` latency (ns/op). */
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

const targets = ['/users', '/users/me', '/users/42', '/orgs/a/repos/b', '/files/x/y/z', '/', '/missing'];
const N = 200_000;

// Warmup
for (let i = 0; i < 20_000; i++) {
  const p = targets[i % targets.length];
  if (p !== undefined) router.match('GET', p);
}

const start = performance.now();
for (let i = 0; i < N; i++) {
  const p = targets[i % targets.length];
  if (p !== undefined) router.match('GET', p);
}
const elapsedMs = performance.now() - start;
const nsPerOp = (elapsedMs * 1e6) / N;

console.log(tupikLine(['@tupik/core']));
console.log(`routes=${router.size} iterations=${N} total=${elapsedMs.toFixed(2)}ms`);
console.log(`latency=${nsPerOp.toFixed(1)}ns/op (target <150ns/op)`);
console.log(`cache=${JSON.stringify(router.cacheStats)}`);
