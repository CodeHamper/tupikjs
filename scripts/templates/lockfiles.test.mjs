// Unit tests of the template lockfile check (scripts/templates/lockfiles.mjs --check): a valid lockfile passes, and
// every planted defect is refused. No network and no npm.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { repoRoot } from './generate.mjs';
import { LOCKED_TEMPLATES, checkLockfiles, overrideSelector, registryTarball, validateLockfile, workspacePackages } from './lockfiles.mjs';
import { WS_OVERRIDE } from './overlays.mjs';
import { TEMPLATES } from './templates.mjs';

const versions = new Map([
  ['@tupik/core', '2.0.0'],
  ['@tupik/node', '2.0.0'],
  ['@tupik/pages', '0.9.0'],
]);

const manifest = {
  name: 'app',
  dependencies: { '@tupik/core': '^2.0.0', '@tupik/node': '^2.0.0' },
  devDependencies: { typescript: '^5.6.0' },
};

function validLock() {
  return {
    name: 'app',
    version: '0.0.0',
    lockfileVersion: 3,
    requires: true,
    packages: {
      '': { name: 'app', version: '0.0.0', dependencies: { ...manifest.dependencies }, devDependencies: { ...manifest.devDependencies } },
      'node_modules/@tupik/core': { version: '2.0.0', resolved: registryTarball('@tupik/core', '2.0.0'), license: 'MIT' },
      'node_modules/@tupik/node': {
        version: '2.0.0',
        resolved: registryTarball('@tupik/node', '2.0.0'),
        dependencies: { '@tupik/core': '^2.0.0' },
      },
      'node_modules/typescript': {
        version: '5.6.3',
        resolved: 'https://registry.npmjs.org/typescript/-/typescript-5.6.3.tgz',
        integrity: 'sha512-AAAA',
        dev: true,
      },
    },
  };
}

const problemsOf = (lock) => validateLockfile('app', manifest, lock, versions);

describe('template lockfile check', () => {
  it('builds the registry tarball URL npm serves', () => {
    assert.equal(registryTarball('@tupik/core', '1.9.0'), 'https://registry.npmjs.org/@tupik/core/-/core-1.9.0.tgz');
    assert.equal(registryTarball('create-tupik', '1.9.0'), 'https://registry.npmjs.org/create-tupik/-/create-tupik-1.9.0.tgz');
  });

  it('accepts a valid lockfile, as an object or as text', () => {
    assert.deepEqual(problemsOf(validLock()), []);
    assert.deepEqual(problemsOf(`${JSON.stringify(validLock(), null, 2)}\n`), []);
  });

  it('refuses a workspace entry at a stale version', () => {
    const lock = validLock();
    lock.packages['node_modules/@tupik/core'].version = '1.9.0';
    lock.packages['node_modules/@tupik/core'].resolved = registryTarball('@tupik/core', '1.9.0');
    assert.match(problemsOf(lock).join('\n'), /node_modules\/@tupik\/core is at 1\.9\.0, the workspace is at 2\.0\.0/);
  });

  it('refuses a nested workspace entry at a stale version', () => {
    const lock = validLock();
    lock.packages['node_modules/@tupik/node/node_modules/@tupik/core'] = {
      version: '1.9.0',
      resolved: registryTarball('@tupik/core', '1.9.0'),
    };
    assert.match(problemsOf(lock).join('\n'), /@tupik\/node\/node_modules\/@tupik\/core is at 1\.9\.0/);
  });

  it('refuses a workspace entry whose URL does not match its version', () => {
    const lock = validLock();
    lock.packages['node_modules/@tupik/node'].resolved = registryTarball('@tupik/node', '1.9.0');
    assert.match(problemsOf(lock).join('\n'), /node_modules\/@tupik\/node resolves to .*expected/);
  });

  it('refuses root dependencies that differ from package.json', () => {
    const changed = validLock();
    changed.packages[''].dependencies['@tupik/core'] = 'file:../core.tgz';
    assert.match(problemsOf(changed).join('\n'), /root dependencies differ from package\.json/);
    const extra = validLock();
    extra.packages[''].devDependencies.vitest = '^5.1.2';
    assert.match(problemsOf(extra).join('\n'), /root devDependencies differ from package\.json/);
    const missing = validLock();
    delete missing.packages[''].devDependencies;
    assert.match(problemsOf(missing).join('\n'), /root devDependencies differ from package\.json/);
  });

  it('refuses a resolved file: anywhere', () => {
    const workspaceEntry = validLock();
    workspaceEntry.packages['node_modules/@tupik/core'].resolved = 'file:/work/tupik-core-2.0.0.tgz';
    assert.match(problemsOf(workspaceEntry).join('\n'), /node_modules\/@tupik\/core resolves to a local file/);
    const other = validLock();
    other.packages['node_modules/typescript'].resolved = 'file:../typescript.tgz';
    assert.match(problemsOf(other).join('\n'), /node_modules\/typescript resolves to a local file/);
  });

  it('refuses an integrity hash on a workspace entry', () => {
    const lock = validLock();
    lock.packages['node_modules/@tupik/core'].integrity = 'sha512-BBBB';
    assert.match(problemsOf(lock).join('\n'), /node_modules\/@tupik\/core carries an integrity hash/);
  });

  it('refuses overrides, another lockfileVersion, a missing direct workspace dependency and broken JSON', () => {
    const overrides = validLock();
    overrides.packages[''].overrides = { '@tupik/core': 'file:../core.tgz' };
    assert.match(problemsOf(overrides).join('\n'), /root package entry carries overrides/);
    const version = validLock();
    version.lockfileVersion = 2;
    assert.match(problemsOf(version).join('\n'), /lockfileVersion is 2, expected 3/);
    const missing = validLock();
    delete missing.packages['node_modules/@tupik/node'];
    assert.match(problemsOf(missing).join('\n'), /@tupik\/node is missing from the lockfile/);
    assert.match(problemsOf('{ not json').join('\n'), /not valid JSON/);
  });

  it('parses override selectors written as name@comparators, and only those', () => {
    const ws = overrideSelector('ws@>=8.0.0 <8.23.4');
    assert.equal(ws?.name, 'ws');
    assert.equal(ws?.matches('8.23.1'), true);
    assert.equal(ws?.matches('8.0.0'), true);
    assert.equal(ws?.matches('8.23.4'), false);
    assert.equal(ws?.matches('7.5.10'), false);
    assert.equal(ws?.matches('not-a-version'), false);
    assert.equal(overrideSelector('@scope/pkg@<2.0.0')?.name, '@scope/pkg');
    assert.equal(overrideSelector('@scope/pkg@<2.0.0')?.matches('1.9.9'), true);
    assert.equal(overrideSelector('@tupik/core'), undefined);
    assert.equal(overrideSelector('ws@^8.0.0'), undefined);
  });

  it('refuses an entry still at a version package.json overrides, at any depth', () => {
    const overridden = { ...manifest, overrides: { ...WS_OVERRIDE } };
    const check = (lock) => validateLockfile('app', overridden, lock, versions);
    const patched = validLock();
    patched.packages['node_modules/ws'] = { version: '8.23.4', resolved: 'https://registry.npmjs.org/ws/-/ws-8.23.4.tgz', dev: true };
    patched.packages['node_modules/legacy/node_modules/ws'] = { version: '7.5.10', dev: true };
    assert.deepEqual(check(patched), []);
    const top = structuredClone(patched);
    top.packages['node_modules/ws'].version = '8.23.1';
    assert.match(check(top).join('\n'), /node_modules\/ws is at 8\.23\.1, which package\.json overrides/);
    const nested = structuredClone(patched);
    nested.packages['node_modules/miniflare/node_modules/ws'] = { version: '8.23.1', dev: true };
    assert.match(check(nested).join('\n'), /node_modules\/miniflare\/node_modules\/ws is at 8\.23\.1/);
    // Without the override in package.json the same lockfile is not judged on ws.
    assert.deepEqual(problemsOf(top), []);
  });

  it('locks every template whose Dockerfile runs npm, and only those', () => {
    const expected = TEMPLATES.filter((spec) => spec.deploy.includes('docker') && spec.runtime !== 'bun').map((spec) => spec.slug);
    assert.deepEqual(LOCKED_TEMPLATES, expected);
    assert.equal(LOCKED_TEMPLATES.length, 9);
  });

  it('every committed template lockfile is valid, and a missing one is reported', () => {
    const current = new Map([...workspacePackages()].map(([name, pkg]) => [name, pkg.version]));
    for (const slug of LOCKED_TEMPLATES) {
      const dir = join(repoRoot, 'templates', slug);
      const lockPath = join(dir, 'package-lock.json');
      assert.ok(existsSync(lockPath), `${slug}: package-lock.json is missing`);
      const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
      assert.deepEqual(validateLockfile(slug, pkg, readFileSync(lockPath, 'utf8'), current), [], slug);
    }
    assert.ok(!existsSync(join(repoRoot, 'templates', 'api-bun', 'package-lock.json')));
  });

  it('reports a missing lockfile and a lockfile on a template that does not use npm', () => {
    const root = mkdtempSync(join(tmpdir(), 'tupik-lockfiles-test-'));
    const write = (file, value) => {
      mkdirSync(join(root, file, '..'), { recursive: true });
      writeFileSync(join(root, file), typeof value === 'string' ? value : JSON.stringify(value));
    };
    try {
      write('packages/core/package.json', { name: '@tupik/core', version: '2.0.0' });
      write('packages/node/package.json', { name: '@tupik/node', version: '2.0.0' });
      write('packages/private/package.json', { name: 'internal', version: '0.0.0', private: true });
      write('templates/app/package.json', manifest);
      write('templates/bun-app/package.json', { name: 'bun-app' });
      assert.deepEqual(checkLockfiles(root, ['app']), ['app: package-lock.json is missing']);
      write('templates/app/package-lock.json', validLock());
      assert.deepEqual(checkLockfiles(root, ['app']), []);
      write('templates/bun-app/package-lock.json', validLock());
      assert.deepEqual(checkLockfiles(root, ['app']), ['bun-app: has a package-lock.json but its Dockerfile does not install with npm']);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
