// Tests of the number helpers of the benchmarks. Run: node --test benchmarks/numbers.test.mjs
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { envNumber, median, positive, quantile, readBudgets } from './lib/numbers.mjs';

test('positive takes numbers above zero and nothing else', () => {
  assert.equal(positive('0.8'), 0.8);
  assert.equal(positive(200), 200);
  assert.equal(positive(' 3 '), 3);
  for (const value of ['', ' ', '0', 0, -1, '-1', 'abc', '200ns', '1,5', Number.NaN, Infinity, 'Infinity', null, undefined, true, [5]]) {
    assert.equal(positive(value), undefined, JSON.stringify(value));
  }
});

test('envNumber falls back only when the variable is unset or empty', () => {
  assert.equal(envNumber({}, 'X', 7), 7);
  assert.equal(envNumber({ X: '' }, 'X', 7), 7);
  assert.equal(envNumber({ X: '2.5' }, 'X', 7), 2.5);
  for (const X of [' ', '0', '-2', 'abc', '10s']) assert.throws(() => envNumber({ X }, 'X', 7), /^Error: X=.* is not a positive number$/, X);
  assert.throws(() => envNumber({ X: '2.5' }, 'X', 7, { integer: true }), /positive integer/);
});

test('readBudgets reads the committed file and refuses a missing or malformed one', (t) => {
  assert.deepEqual(readBudgets(), JSON.parse(readFileSync(new URL('./budgets.json', import.meta.url), 'utf8')));
  const dir = mkdtempSync(join(tmpdir(), 'tupik-budgets-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  assert.throws(() => readBudgets(join(dir, 'missing.json')), /cannot read the budgets/);
  for (const text of ['', '{', 'null', '[]', '5']) {
    writeFileSync(join(dir, 'budgets.json'), text);
    assert.throws(() => readBudgets(join(dir, 'budgets.json')), /budgets/, JSON.stringify(text));
  }
});

test('median sorts by value, not as text, and leaves the input alone', () => {
  const values = [100, 9, 20];
  assert.equal(median(values), 20);
  assert.deepEqual(values, [100, 9, 20]);
  assert.equal(median([4, 1, 3, 2]), 2.5);
  assert.equal(median([5]), 5);
  assert.throws(() => median([]), /no values/);
});

test('quantile answers a sample that was measured, never more than the exact position', () => {
  const values = Array.from({ length: 40 }, (_, i) => 40 - i);
  assert.equal(quantile(values, 0), 1);
  assert.equal(quantile(values, 0.1), 4);
  assert.equal(quantile(values, 0.5), 20);
  assert.equal(quantile(values, 0.9), 36);
  assert.equal(quantile(values, 1), 40);
  assert.equal(quantile([3], 0.9), 3);
  for (const q of [-0.1, 1.1, Number.NaN]) assert.throws(() => quantile(values, q), /between 0 and 1/);
  assert.throws(() => quantile([], 0.5), /no values/);
});

test('quantile grows with q', () => {
  // A fixed sequence with no order in it, so a failure is the same on every run.
  const values = Array.from({ length: 97 }, (_, i) => (i * 7919) % 1009);
  let previous = -Infinity;
  for (let step = 0; step <= 100; step++) {
    const value = quantile(values, step / 100);
    assert.ok(value >= previous && values.includes(value), `q=${step / 100}`);
    previous = value;
  }
});
