// Tests of the version header every benchmark prints. Run: node --test benchmarks/versions.test.mjs
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { benchmarkEnvironment, formatTupikLine, gitCommit, REPO_ROOT, tupikLine, tupikVersions, UNKNOWN_COMMIT } from './versions.mjs';

const manifestVersion = (dir) => JSON.parse(readFileSync(new URL(`../packages/${dir}/package.json`, import.meta.url), 'utf8')).version;

/** A folder with `packages/core` in it, removed when the test ends. */
function fakeRepo(t, manifest = { name: '@tupik/core', version: '9.8.7' }) {
  const root = mkdtempSync(join(tmpdir(), 'tupik-versions-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'packages', 'core'), { recursive: true });
  writeFileSync(join(root, 'packages', 'core', 'package.json'), JSON.stringify(manifest));
  return root;
}

function git(root, ...args) {
  const result = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false', ...args], { cwd: root, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout.trim();
}

test('tupikVersions reads the workspace manifests, in the order asked', () => {
  const versions = tupikVersions(['@tupik/pages', '@tupik/core']);
  assert.deepEqual(versions, { '@tupik/pages': manifestVersion('pages'), '@tupik/core': manifestVersion('core') });
  assert.deepEqual(Object.keys(versions), ['@tupik/pages', '@tupik/core']);
});

test('a package without a version fails instead of reporting an empty one', (t) => {
  assert.throws(() => tupikVersions(['@tupik/core'], fakeRepo(t, { name: '@tupik/core' })), /no version/);
  assert.throws(() => tupikVersions(['@tupik/nope']));
});

test('formatTupikLine is one stable line', () => {
  assert.equal(
    formatTupikLine({ tupik: { '@tupik/core': '1.2.3', '@tupik/node': '1.2.4' }, commit: 'abc1234', node: 'v24.0.0' }),
    'Tupik @tupik/core 1.2.3 · @tupik/node 1.2.4 · commit abc1234 · Node v24.0.0',
  );
  assert.equal(formatTupikLine({ tupik: { '@tupik/bun': '1.2.3' }, commit: 'abc1234', node: 'v24.0.0', bun: '1.4.0' }), 'Tupik @tupik/bun 1.2.3 · commit abc1234 · Bun 1.4.0');
});

test('outside git the commit is unknown and the versions are still reported', (t) => {
  const environment = benchmarkEnvironment(['@tupik/core'], fakeRepo(t));
  assert.equal(environment.commit, UNKNOWN_COMMIT);
  assert.deepEqual(environment.tupik, { '@tupik/core': '9.8.7' });
  assert.equal(environment.node, process.version);
  assert.match(environment.date, /^\d{4}-\d{2}-\d{2}T/);
});

test('gitCommit names HEAD, marks changed packages as dirty and ignores an enclosing repository', (t) => {
  const root = fakeRepo(t);
  git(root, 'init', '-q');
  git(root, 'add', '.');
  git(root, 'commit', '-q', '-m', 'first');
  const head = git(root, 'rev-parse', '--short=7', 'HEAD');
  assert.equal(gitCommit(root), head);
  writeFileSync(join(root, 'notes.txt'), 'outside packages/');
  assert.equal(gitCommit(root), head);
  writeFileSync(join(root, 'packages', 'core', 'index.js'), '');
  assert.equal(gitCommit(root), `${head}-dirty`);
  assert.equal(gitCommit(join(root, 'packages')), UNKNOWN_COMMIT);
});

test('the line does not depend on the working directory', () => {
  const script = `import(${JSON.stringify(new URL('./versions.mjs', import.meta.url).href)}).then((m) => console.log(m.tupikLine(['@tupik/core'])))`;
  const result = spawnSync(process.execPath, ['-e', script], { cwd: tmpdir(), encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout.trim(), tupikLine(['@tupik/core']));
});

test('every benchmark script reports the Tupik version', () => {
  const dir = join(REPO_ROOT, 'benchmarks');
  // Not benchmarks: this helper, and a placeholder that measures nothing.
  const exempt = new Set(['versions.mjs', 'throughput.bench.ts']);
  const scripts = readdirSync(dir).filter((file) => /\.(mjs|ts)$/.test(file) && !file.endsWith('.test.mjs') && !exempt.has(file));
  assert.ok(scripts.length >= 10, scripts.join(', '));
  for (const file of [...scripts, 'types/run.mjs', 'pages-bench/run.mjs']) {
    const source = readFileSync(join(dir, file), 'utf8');
    assert.match(source, /from '\.\.?\/versions\.mjs'/, file);
    assert.match(source, /(?:console\.(?:log|error)\(|L\.push\(|`- \$\{)(?:formatTupikLine|tupikLine)\(/, file);
  }
});

test('the JSON reports carry the versions and the commit', () => {
  const read = (file) => readFileSync(join(REPO_ROOT, 'benchmarks', file), 'utf8');
  assert.match(read('pages-bench/run.mjs'), /tupik: environment\.tupik,\s+commit: environment\.commit,/);
  assert.match(read('parity.mjs'), /env: \{ node: process\.version, tupik, commit,/);
  assert.match(read('compare.mjs'), /Object\.assign\(env, \{ tupik, commit \}\)/);
});
