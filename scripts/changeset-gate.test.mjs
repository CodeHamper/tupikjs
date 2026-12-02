import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { evaluateChangesetGate } from './changeset-gate.mjs';

test('no package change: passes without a changeset', () => {
  assert.equal(evaluateChangesetGate(['apps/docs/src/x.astro', '.github/workflows/ci.yml', 'docs/RELEASING.md']).ok, true);
});

test('package change without changeset: fails', () => {
  const r = evaluateChangesetGate(['packages/core/src/app.ts', 'packages/core/README.md']);
  assert.equal(r.ok, false);
  assert.deepEqual(r.packageFiles, ['packages/core/src/app.ts', 'packages/core/README.md']);
});

test('package change with a changeset: passes', () => {
  assert.equal(evaluateChangesetGate(['packages/core/src/app.ts', '.changeset/brave-fox.md']).ok, true);
});

test('the changeset README and config do not count as a changeset', () => {
  assert.equal(evaluateChangesetGate(['packages/node/src/server.ts', '.changeset/README.md', '.changeset/config.json']).ok, false);
});

test('root-level files named like packages do not trigger the gate', () => {
  assert.equal(evaluateChangesetGate(['benchmarks/packages/x.ts', 'packages.json']).ok, true);
});

test('CLI against a real git history: fails, then passes once a changeset is committed', () => {
  const script = fileURLToPath(new URL('./changeset-gate.mjs', import.meta.url));
  const dir = mkdtempSync(join(tmpdir(), 'changeset-gate-'));
  const git = (...args) => execFileSync('git', args, { cwd: dir, encoding: 'utf8' });
  try {
    git('init', '-q', '-b', 'main');
    git('config', 'user.email', 'ci@example.invalid');
    git('config', 'user.name', 'ci');
    mkdirSync(join(dir, 'packages/core'), { recursive: true });
    mkdirSync(join(dir, '.changeset'));
    writeFileSync(join(dir, 'packages/core/a.ts'), 'export {};\n');
    git('add', '.');
    git('commit', '-qm', 'base');
    git('checkout', '-qb', 'feature');
    writeFileSync(join(dir, 'packages/core/a.ts'), 'export const a = 1;\n');
    git('commit', '-qam', 'change');
    const run = () => spawnSync(process.execPath, [script, 'main'], { cwd: dir, encoding: 'utf8' });
    const failing = run();
    assert.equal(failing.status, 1, failing.stdout + failing.stderr);
    assert.match(failing.stderr, /packages\/core\/a\.ts/);
    writeFileSync(join(dir, '.changeset/brave-fox.md'), "---\n'@tupik/core': patch\n---\n\nfix\n");
    git('add', '.');
    git('commit', '-qm', 'changeset');
    const passing = run();
    assert.equal(passing.status, 0, passing.stdout + passing.stderr);
    assert.equal(spawnSync(process.execPath, [script], { cwd: dir }).status, 2);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
