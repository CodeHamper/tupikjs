// Tests of the pure helpers of the drivers benchmark. Run: node --test benchmarks/drivers.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readOptions, roundOrder, summarize } from './drivers.bench.mjs';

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

test('summarize refuses a sample that is not a measurement', () => {
  for (const bad of [Number.NaN, undefined, -1, Number.POSITIVE_INFINITY, '100']) {
    assert.throws(() => summarize([round(100, 1), round(bad, 1)]), /reqPerSec/, String(bad));
    assert.throws(() => summarize([round(100, 1), round(100, bad)]), /p99/, String(bad));
  }
  assert.throws(() => summarize([round(1, 1, { errors: undefined })]), /errors/);
});

test('summarize does not depend on the order of the rounds and keeps the mean inside the range', () => {
  const rounds = [round(28106.4, 4), round(30092.2, 5), round(27950.9, 9), round(28300.1, 3)];
  const expected = summarize(rounds);
  for (let shift = 1; shift < rounds.length; shift++) {
    assert.deepEqual(summarize([...rounds.slice(shift), ...rounds.slice(0, shift)]), expected);
  }
  assert.ok(expected.min <= expected.reqPerSec && expected.reqPerSec <= expected.max);
  assert.equal(expected.p99, 4.5);
  assert.deepEqual(rounds.map((r) => r.p99), [4, 5, 9, 3]);
});

test('readOptions takes the defaults and the environment, and refuses what would measure nothing', () => {
  const defaults = { connections: 64, duration: 8, rounds: 6, workers: 4, clientThreads: 4 };
  assert.deepEqual(readOptions({}), defaults);
  assert.deepEqual(readOptions({ BENCH_ROUNDS: '' }), defaults);
  assert.deepEqual(readOptions({ BENCH_ROUNDS: '3', BENCH_CONNECTIONS: '10' }), { ...defaults, rounds: 3, connections: 10 });
  for (const value of ['0', '-1', 'abc', '1.5', ' ']) assert.throws(() => readOptions({ BENCH_ROUNDS: value }), /BENCH_ROUNDS/, JSON.stringify(value));
});
