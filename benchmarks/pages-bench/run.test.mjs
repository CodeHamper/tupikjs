// Tests of the pure helpers of the build benchmark, and of the results it publishes in the README.
// Run: node --test benchmarks/pages-bench/run.test.mjs. Importing run.mjs must not build anything.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { kb, kindOf, selectFixtures, table } from './run.mjs';

test('selectFixtures keeps the order of the report and refuses an unknown name', () => {
  assert.deepEqual(selectFixtures([]), ['tupik', 'astro', 'next']);
  assert.deepEqual(selectFixtures(['--only', 'next,tupik']), ['tupik', 'next']);
  assert.deepEqual(selectFixtures(['--only', 'astro, astro']), ['astro']);
  // `tupik,asto` used to run Tupik alone and overwrite results.json with one tool.
  for (const value of ['tupik,asto', 'nope', '', 'tupik,']) assert.throws(() => selectFixtures(['--only', value]), /tupik, astro, next/, value);
  assert.throws(() => selectFixtures(['--only']), /--only takes/);
});

test('kindOf puts every file in one column', () => {
  assert.deepEqual(
    ['a/index.html', 'A.HTML', 'x.css', 'x.js', 'x.mjs', 'x.js.map', 'x.txt', 'x.json', 'LICENSE'].map(kindOf),
    ['html', 'html', 'css', 'js', 'js', 'other', 'other', 'other', 'other'],
  );
});

test('kb is 1000 bytes with one decimal', () => {
  assert.deepEqual([0, 194, 771, 129679, 1849974].map(kb), ['0.0', '0.2', '0.8', '129.7', '1850.0']);
});

test('table is aligned Markdown with the numbers on the right', () => {
  assert.equal(
    table([['tool', 'ms'], ['a', '7'], ['longer', '12345']]),
    ['| tool   |    ms |', '| ------ | ----: |', '| a      |     7 |', '| longer | 12345 |'].join('\n'),
  );
});

test('the published run is inside the range the README gives for each tool', () => {
  const reference = readFileSync(new URL('./README.md', import.meta.url), 'utf8').split('## Reference results')[1] ?? '';
  const rows = reference.split('\n').filter((line) => /^\| (Tupik Pages|Astro|Next\.js) \|/.test(line)).map((line) => line.split('|').slice(1, -1).map((cell) => cell.trim()));
  assert.equal(rows.length, 6);
  for (const [label, cold, cached] of rows.slice(0, 3)) {
    const range = rows.slice(3).find((row) => row[0] === label);
    for (const [value, text] of [[cold, range?.[1]], [cached, range?.[2]]]) {
      const [low, high] = (text ?? '').split(' to ').map(Number);
      assert.ok(low <= Number(value) && Number(value) <= high, `${label}: ${value} in ${text}`);
    }
  }
});
