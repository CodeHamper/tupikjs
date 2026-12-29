import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { changesetPackages, evaluateChangesetGate } from './changeset-gate.mjs';

const publicPackageOf = (dir) => ({ core: '@tupik/core', node: '@tupik/node', ui: '@tupik/ui', private: undefined })[dir];

test('no package change: passes without a changeset', () => {
  assert.equal(evaluateChangesetGate(['apps/docs/src/x.tsx', '.github/workflows/ci.yml', 'docs/RELEASING.md'], { publicPackageOf }).ok, true);
});

test('package change without changeset: fails', () => {
  const r = evaluateChangesetGate(['packages/core/src/app.ts', 'packages/core/README.md'], { publicPackageOf });
  assert.equal(r.ok, false);
  assert.deepEqual(r.packageFiles, ['packages/core/src/app.ts', 'packages/core/README.md']);
  assert.deepEqual(r.uncovered, ['@tupik/core']);
});

test('package change covered by a changeset that names it: passes', () => {
  const r = evaluateChangesetGate(['packages/core/src/app.ts', '.changeset/brave-fox.md'], { publicPackageOf, coveredPackages: ['@tupik/core'] });
  assert.equal(r.ok, true);
});

test('a changeset for another package does not cover the changed one', () => {
  const r = evaluateChangesetGate(['packages/node/src/server.ts', '.changeset/brave-fox.md'], { publicPackageOf, coveredPackages: ['@tupik/core'] });
  assert.equal(r.ok, false);
  assert.deepEqual(r.uncovered, ['@tupik/node']);
});

test('every changed publishable package must be covered, not just one', () => {
  const files = ['packages/core/src/a.ts', 'packages/node/src/b.ts', '.changeset/brave-fox.md'];
  assert.equal(evaluateChangesetGate(files, { publicPackageOf, coveredPackages: ['@tupik/core'] }).ok, false);
  assert.equal(evaluateChangesetGate(files, { publicPackageOf, coveredPackages: ['@tupik/core', '@tupik/node'] }).ok, true);
});

test('a package of a fixed group is covered when the changeset names another package of the group', () => {
  // The release PR of a fixed group bumps every package in it, even those no changeset names.
  const files = ['packages/core/package.json', 'packages/node/CHANGELOG.md', '.changeset/brave-fox.md'];
  const fixedGroups = [['@tupik/core', '@tupik/node'], ['@tupik/ui']];
  assert.equal(evaluateChangesetGate(files, { publicPackageOf, coveredPackages: ['@tupik/node'], fixedGroups }).ok, true);
  assert.equal(evaluateChangesetGate(files, { publicPackageOf, coveredPackages: ['@tupik/ui'], fixedGroups }).ok, false);
});

test('a changed private package needs no changeset', () => {
  assert.equal(evaluateChangesetGate(['packages/private/src/x.ts'], { publicPackageOf }).ok, true);
});

test('the changeset README and config do not count as a changeset', () => {
  assert.equal(evaluateChangesetGate(['packages/node/src/server.ts', '.changeset/README.md', '.changeset/config.json'], { publicPackageOf, coveredPackages: [] }).ok, false);
});

test('root-level files named like packages do not trigger the gate', () => {
  assert.equal(evaluateChangesetGate(['benchmarks/packages/x.ts', 'packages.json'], { publicPackageOf }).ok, true);
});

test('test-only package changes pass with an empty changeset', () => {
  const files = ['packages/ui/test/contrast.test.mjs', '.changeset/empty.md'];
  assert.equal(evaluateChangesetGate(files, { publicPackageOf, emptyChangeset: true }).ok, true);
  assert.equal(evaluateChangesetGate(files, { publicPackageOf }).ok, false);
  assert.equal(evaluateChangesetGate(['packages/ui/test/contrast.test.mjs'], { publicPackageOf, emptyChangeset: true }).ok, true);
  assert.equal(evaluateChangesetGate(['packages/ui/src/contrast.test.ts', '.changeset/empty.md'], { publicPackageOf, emptyChangeset: true }).ok, true);
});

test('an empty changeset does not cover source changes or mixed package changes', () => {
  const files = ['packages/ui/test/contrast.test.mjs', 'packages/ui/src/components/button.css', '.changeset/empty.md'];
  assert.equal(evaluateChangesetGate(files, { publicPackageOf, emptyChangeset: true }).ok, false);
  assert.deepEqual(evaluateChangesetGate(files, { publicPackageOf, emptyChangeset: true }).uncovered, ['@tupik/ui']);
});

test('changesetPackages reads the frontmatter names and ignores the body', () => {
  assert.deepEqual(changesetPackages("---\n'@tupik/core': patch\n\"@tupik/node\": minor\n---\n\n'@tupik/ui': major\n"), ['@tupik/core', '@tupik/node']);
  assert.deepEqual(changesetPackages('sem frontmatter'), []);
  assert.deepEqual(changesetPackages('---\n---\n'), []);
});

test('release PR: files the version script syncs do not ask for a changeset', () => {
  const files = ['.changeset/brave-fox.md', 'packages/ui/package.json', 'packages/create-tupik/src/pages-starter/index.ts'];
  const options = { publicPackageOf: (dir) => ({ ui: '@tupik/ui', 'create-tupik': 'create-tupik' })[dir], coveredPackages: ['@tupik/ui'] };
  const release = evaluateChangesetGate(files, { ...options, releasePr: true });
  assert.equal(release.ok, true);
  assert.deepEqual(release.packageFiles, ['packages/ui/package.json']);
  const feature = evaluateChangesetGate(files, options);
  assert.equal(feature.ok, false, 'outside a release PR the same file still needs a changeset');
  assert.deepEqual(feature.uncovered, ['create-tupik']);
});

test('release PR: another create-tupik file still asks for a changeset', () => {
  const r = evaluateChangesetGate(['.changeset/brave-fox.md', 'packages/create-tupik/src/prompts.ts'], {
    publicPackageOf: () => 'create-tupik',
    coveredPackages: ['@tupik/ui'],
    releasePr: true,
  });
  assert.deepEqual(r.uncovered, ['create-tupik']);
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
    writeFileSync(join(dir, 'packages/core/package.json'), JSON.stringify({ name: '@tupik/core', version: '1.0.0' }));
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
