// Tests of the pure helpers of the drivers benchmark. Run: node --test benchmarks/drivers.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { roundOrder, summarize } from './drivers.bench.mjs';

const round = (reqPerSec, p99, extra = {}) => ({ reqPerSec, p50: 1, p99, errors: 0, non2xx: 0, ...extra });

test('summarize reports the mean, the range and the median latency', () => {
  assert.deepEqual(summarize([round(100, 9), round(300, 2), round(200, 3)]), { reqPerSec: 200, min: 100, max: 300, p50: 1, p99: 3, failed: 0 });
  assert.equal(summarize([round(1, 2), round(1, 4)]).p99, 3);
});

test('summarize adds up failed requests instead of hiding them', () => {
  assert.equal(summarize([round(1, 1, { errors: 2 }), round(1, 1, { non2xx: 3 })]).failed, 5);
  assert.throws(() => summarize([]), /no rounds/);
});

test('every driver takes each position once in as many rounds as there are drivers', () => {
  const names = ['a', 'b', 'c'];
  assert.deepEqual([0, 1, 2, 3].map((n) => roundOrder(names, n).join('')), ['abc', 'bca', 'cab', 'abc']);
});
