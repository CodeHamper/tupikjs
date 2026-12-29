import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { after, describe, it } from 'node:test';
import { buildSbom, licenseExpression, parseLockfile } from './generate-sbom.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const SCRIPT = join(ROOT, 'scripts', 'generate-sbom.mjs');
const work = mkdtempSync(join(tmpdir(), 'tupik-sbom-'));
after(() => rmSync(work, { recursive: true, force: true }));

const lockText = readFileSync(join(ROOT, 'pnpm-lock.yaml'), 'utf8');
const lock = parseLockfile(lockText);
const manifests = readdirSync(join(ROOT, 'packages'))
  .map((dir) => ({ dir, ...JSON.parse(readFileSync(join(ROOT, 'packages', dir, 'package.json'), 'utf8')) }))
  .filter((manifest) => manifest.private !== true && manifest.version !== '0.0.0');
const created = new Date('2026-01-02T03:04:05.678Z');
const sbom = buildSbom({ created });

const TYPES = ['DESCRIBES', 'CONTAINS', 'DEPENDS_ON', 'DEV_DEPENDENCY_OF', 'OPTIONAL_DEPENDENCY_OF', 'PROVIDED_DEPENDENCY_OF'];

/** What is wrong with a document, following the fields SPDX 2.3 requires and the ones this SBOM promises. */
function problems(doc) {
  const found = [];
  const check = (ok, message) => ok || found.push(message);
  const walk = (value, path) => {
    if (value === null || value === undefined || value === '') found.push(`empty ${path}`);
    else if (typeof value === 'object') for (const [key, child] of Object.entries(value)) walk(child, `${path}.${key}`);
  };
  walk(doc, 'document');
  check(doc.spdxVersion === 'SPDX-2.3', 'spdxVersion');
  check(doc.dataLicense === 'CC0-1.0', 'dataLicense');
  check(doc.SPDXID === 'SPDXRef-DOCUMENT', 'document SPDXID');
  check(Boolean(doc.name), 'document name');
  check(/^https:\/\/[^#\s]+$/.test(doc.documentNamespace), 'documentNamespace');
  check(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(doc.creationInfo.created), 'created');
  check(doc.creationInfo.creators.every((creator) => /^(Organization|Tool): \S/.test(creator)), 'creators');
  const ids = new Set([doc.SPDXID]);
  for (const pkg of doc.packages) {
    check(/^SPDXRef-[A-Za-z0-9.-]+$/.test(pkg.SPDXID), `SPDXID ${pkg.SPDXID}`);
    check(!ids.has(pkg.SPDXID), `duplicate ${pkg.SPDXID}`);
    ids.add(pkg.SPDXID);
    for (const field of ['name', 'versionInfo', 'supplier', 'licenseConcluded', 'licenseDeclared', 'copyrightText']) {
      check(typeof pkg[field] === 'string', `${field} of ${pkg.SPDXID}`);
    }
    check(/^(git\+)?https:\/\/\S+$/.test(pkg.downloadLocation), `downloadLocation of ${pkg.SPDXID}`);
    check(pkg.filesAnalyzed === false, `filesAnalyzed of ${pkg.SPDXID}`);
    for (const sum of pkg.checksums ?? []) {
      check(sum.algorithm === 'SHA512' && /^[0-9a-f]{128}$/.test(sum.checksumValue), `checksum of ${pkg.SPDXID}`);
    }
    if (pkg.primaryPackagePurpose === 'SOURCE') continue;
    const purl = pkg.externalRefs?.[0]?.referenceLocator ?? '';
    const npm = /^pkg:npm\/((?:%40[a-z0-9~._-]+\/)?[A-Za-z0-9._-]+)@([^@?\s]+)$/.exec(purl);
    const npmOk = npm && decodeURIComponent(npm[1]) === pkg.name && decodeURIComponent(npm[2]) === pkg.versionInfo;
    check(npmOk || /^pkg:github\/[a-z0-9._-]+\/[a-z0-9._-]+@[0-9a-f]{40}$/.test(purl), `purl of ${pkg.SPDXID}`);
  }
  for (const { spdxElementId, relationshipType, relatedSpdxElement } of doc.relationships) {
    const label = `${spdxElementId} ${relationshipType} ${relatedSpdxElement}`;
    check(ids.has(spdxElementId) && ids.has(relatedSpdxElement), `dangling ${label}`);
    check(TYPES.includes(relationshipType), `type ${label}`);
  }
  return found;
}

const idOf = (doc, name, version) => doc.packages.find((pkg) => pkg.name === name && pkg.versionInfo === version)?.SPDXID;
const has = (doc, from, type, to) =>
  doc.relationships.some((r) => r.spdxElementId === from && r.relationshipType === type && r.relatedSpdxElement === to);

describe('the SBOM of this repository', () => {
  it('has the fields SPDX 2.3 requires', () => assert.deepEqual(problems(sbom), []));

  it('refuses a document with a planted defect', () => {
    const plant = (change) => {
      const doc = structuredClone(sbom);
      change(doc);
      return problems(doc).length;
    };
    assert.ok(plant((doc) => (doc.packages[5].versionInfo = null)));
    assert.ok(plant((doc) => (doc.packages[5].externalRefs[0].referenceLocator = 'pkg:npm/@scope/x@1')));
    assert.ok(plant((doc) => (doc.packages[5].SPDXID = doc.packages[6].SPDXID)));
    assert.ok(plant((doc) => doc.packages.pop()));
    assert.ok(plant((doc) => delete doc.packages[5].downloadLocation));
  });

  it('describes every publishable package, with its license', () => {
    assert.ok(manifests.length > 0);
    for (const { name, version } of manifests) {
      const pkg = sbom.packages.find((entry) => entry.name === name && entry.versionInfo === version);
      assert.ok(pkg, `${name}@${version} is missing`);
      assert.equal(pkg.licenseDeclared, 'MIT');
      assert.equal(pkg.licenseConcluded, 'MIT');
      assert.match(pkg.copyrightText, /^Copyright/);
      assert.ok(has(sbom, 'SPDXRef-DOCUMENT', 'DESCRIBES', pkg.SPDXID), `${name} is not described`);
    }
  });

  it('has every package of the lockfile, with its checksum', () => {
    const listed = new Set(sbom.packages.map((pkg) => `${pkg.name}@${pkg.versionInfo}`));
    for (const [key, entry] of Object.entries(lock.packages)) {
      const name = key.slice(0, key.indexOf('@', 1));
      const id = entry.version ? `${name}@${entry.version}` : key;
      assert.ok(listed.has(id), `${id} is missing`);
    }
    const typescript = sbom.packages.find((pkg) => pkg.name === 'typescript');
    const { integrity } = lock.packages[`typescript@${typescript.versionInfo}`].resolution;
    assert.equal(`sha512-${Buffer.from(typescript.checksums[0].checksumValue, 'hex').toString('base64')}`, integrity);
    assert.equal(typescript.licenseDeclared, 'Apache-2.0');
  });

  it('relates every runtime, workspace and peer dependency of a published package', () => {
    const version = (name) => manifests.find((manifest) => manifest.name === name)?.version;
    for (const manifest of manifests) {
      const own = idOf(sbom, manifest.name, manifest.version);
      const targets = sbom.relationships.filter((r) => r.spdxElementId === own && r.relationshipType === 'DEPENDS_ON');
      const names = targets.map((r) => sbom.packages.find((pkg) => pkg.SPDXID === r.relatedSpdxElement).name);
      assert.deepEqual(names.sort(), Object.keys(manifest.dependencies ?? {}).sort(), manifest.name);
      for (const name of Object.keys(manifest.dependencies ?? {})) {
        if (version(name)) assert.ok(has(sbom, own, 'DEPENDS_ON', idOf(sbom, name, version(name))), `${manifest.name} -> ${name}`);
      }
    }
    const hono = sbom.packages.find((pkg) => pkg.name === 'hono').SPDXID;
    assert.ok(has(sbom, hono, 'PROVIDED_DEPENDENCY_OF', idOf(sbom, '@tupik/hono', version('@tupik/hono'))));
  });

  it('relates an installed peer of a published package only as provided', () => {
    let checked = 0;
    for (const manifest of manifests) {
      const own = idOf(sbom, manifest.name, manifest.version);
      const importer = lock.importers[`packages/${manifest.dir}`];
      for (const name of Object.keys(manifest.peerDependencies ?? {})) {
        const installed = ['dependencies', 'optionalDependencies', 'devDependencies'].some((group) => importer[group]?.[name]);
        const ids = new Set(sbom.packages.filter((pkg) => pkg.name === name).map((pkg) => pkg.SPDXID));
        const types = sbom.relationships
          .filter((r) => (r.spdxElementId === own && ids.has(r.relatedSpdxElement)) || (r.relatedSpdxElement === own && ids.has(r.spdxElementId)))
          .map((r) => r.relationshipType);
        assert.deepEqual([...new Set(types)], installed ? ['PROVIDED_DEPENDENCY_OF'] : [], `${manifest.name} + ${name}`);
        if (installed) checked += 1;
      }
    }
    assert.ok(checked > 0);
  });

  it('keeps the resolved peers of a third party as its dependencies', () => {
    const ids = (name) => sbom.packages.filter((pkg) => pkg.name === name).map((pkg) => pkg.SPDXID);
    for (const [name, peer] of [['preact-render-to-string', 'preact'], ['react-dom', 'react']]) {
      assert.ok(ids(name).length > 0, `${name} left the lockfile: use another package with a peer`);
      for (const id of ids(name)) assert.ok(ids(peer).some((target) => has(sbom, id, 'DEPENDS_ON', target)), `${id} -> ${peer}`);
    }
    // Every edge of every third-party snapshot, so that no rule about peers can drop one.
    const own = new Set(manifests.map((manifest) => manifest.name));
    const pair = (key) => [key.slice(0, key.indexOf('@', 1)), key.slice(key.indexOf('@', 1) + 1)];
    let checked = 0;
    for (const [key, snapshot] of Object.entries(lock.snapshots)) {
      const [name, version] = pair(key.replace(/\(.*$/, ''));
      const from = idOf(sbom, name, version);
      if (own.has(name) || from === undefined) continue; // undefined: a tarball, whose key has no version
      for (const [dependency, resolved] of Object.entries(snapshot.dependencies ?? {})) {
        const to = idOf(sbom, dependency, resolved.replace(/\(.*$/, ''));
        if (to === undefined) continue; // an alias or a tarball
        assert.ok(has(sbom, from, 'DEPENDS_ON', to), `${key} -> ${dependency}`);
        if (lock.packages[`${name}@${version}`].peerDependencies?.[dependency]) checked += 1;
      }
    }
    assert.ok(checked > 10, `only ${checked} peers of third parties`);
  });

  it('relates the peers of another installed version of a published package as provided too', () => {
    const current = new Set(manifests.map(({ name, version }) => `${name}@${version}`));
    const own = new Set(manifests.map((manifest) => manifest.name));
    for (const [key, entry] of Object.entries(lock.packages)) {
      const name = key.slice(0, key.indexOf('@', 1));
      if (!own.has(name) || current.has(key)) continue;
      const id = idOf(sbom, name, key.slice(name.length + 1));
      for (const peer of Object.keys(entry.peerDependencies ?? {})) {
        for (const target of sbom.packages.filter((pkg) => pkg.name === peer)) {
          assert.ok(!has(sbom, id, 'DEPENDS_ON', target.SPDXID), `${key} DEPENDS_ON ${peer}`);
          assert.ok(!has(sbom, target.SPDXID, 'OPTIONAL_DEPENDENCY_OF', id), `${peer} OPTIONAL_DEPENDENCY_OF ${key}`);
        }
      }
    }
  });

  it('leaves no package without a relationship', () => {
    const related = new Set(sbom.relationships.flatMap((r) => [r.spdxElementId, r.relatedSpdxElement]));
    assert.deepEqual(sbom.packages.filter((pkg) => !related.has(pkg.SPDXID)).map((pkg) => pkg.SPDXID), []);
  });

  it('is the same document on every run, but for the creation time', () => {
    const again = buildSbom();
    assert.notEqual(again.creationInfo.created, sbom.creationInfo.created);
    again.creationInfo.created = sbom.creationInfo.created;
    assert.equal(JSON.stringify(again), JSON.stringify(sbom));
  });
});

describe('the lockfile parser', () => {
  it('reads the same values as a complete YAML parser', () => {
    // `yaml` is a dependency of @tupik/pages; only this test uses it.
    const { parse } = createRequire(join(ROOT, 'packages', 'pages', 'package.json'))('yaml');
    const full = parse(lockText, { schema: 'failsafe' });
    const plain = (value) => JSON.parse(JSON.stringify(value));
    assert.deepEqual(plain(lock.importers), plain(full.importers));
    const pick = (packages) =>
      Object.entries(packages).map(([key, { resolution, version, peerDependencies }]) => [key, plain({ resolution, version, peerDependencies })]);
    assert.deepEqual(pick(lock.packages), pick(full.packages));
    const edges = (snapshots) =>
      Object.entries(snapshots).map(([key, { dependencies, optionalDependencies }]) => [key, plain({ dependencies, optionalDependencies })]);
    assert.deepEqual(edges(lock.snapshots), edges(full.snapshots));
  });

  it('refuses what it cannot read', () => {
    const head = "lockfileVersion: '9.0'\n";
    const tail = 'importers:\npackages:\nsnapshots:\n';
    assert.ok(parseLockfile(head + tail));
    assert.throws(() => parseLockfile(`lockfileVersion: '10.0'\n${tail}`), /unsupported lockfileVersion 10\.0/);
    assert.throws(() => parseLockfile(`${head}importers:\npackages:\n`), /no snapshots section/);
    for (const line of ['? long key', '- item', 'a: &anchor b', 'a: |', 'a: "b"', '    a: b', '---']) {
      assert.throws(() => parseLockfile(`${head}${line}\n${tail}`), /pnpm-lock\.yaml:2: unsupported/, line);
    }
  });
});

describe('a small workspace', () => {
  const root = join(work, 'workspace');
  const write = (path, value) => {
    mkdirSync(join(root, path, '..'), { recursive: true });
    writeFileSync(join(root, path), typeof value === 'string' ? value : JSON.stringify(value));
  };
  write('package.json', { name: 'fixture', private: true });
  write('packages/core/package.json', { name: '@tupik/core', version: '2.0.0', license: 'MIT', exports: {} });
  write('packages/new/package.json', { name: '@tupik/new', version: '0.0.0', license: 'MIT' });
  write('packages/app/package.json', {
    name: '@tupik/app', version: '2.0.0', license: 'MIT', dependencies: { '@tupik/core': 'workspace:^', alias: 'npm:a_b@1.0.0' },
    peerDependencies: { host: '^1.0.0', extra: '^1.0.0' }, peerDependenciesMeta: { extra: { optional: true } },
  });
  write('node_modules/.pnpm/a_b@1.0.0/node_modules/a_b/package.json', { name: 'a_b', version: '1.0.0', license: 'SEE LICENSE IN x' });
  const lockfile = `lockfileVersion: '9.0'

importers:

  .: {}

  apps/site:
    dependencies:
      '@tupik/app':
        specifier: ^2.0.0
        version: 2.0.0(extra@1.0.0)(host@1.0.0)

  packages/app:
    dependencies:
      '@tupik/core':
        specifier: workspace:^
        version: link:../core
      alias:
        specifier: npm:a_b@1.0.0
        version: a_b@1.0.0(a-b@1.0.0)
    devDependencies:
      extra:
        specifier: ^1.0.0
        version: 1.0.0
      host:
        specifier: ^1.0.0
        version: 1.0.0

  packages/core: {}

packages:

  '@tupik/app@2.0.0':
    resolution: {integrity: sha512-AAAA}

  '@tupik/core@2.0.0':
    resolution: {integrity: sha512-AAAA}

  a-b@1.0.0:
    resolution: {integrity: sha512-AAAA}

  a_b@1.0.0:
    resolution: {integrity: sha512-AAAA}
    deprecated: |-
      use: something else

  extra@1.0.0:
    resolution: {integrity: sha512-AAAA}

  host@1.0.0:
    resolution: {integrity: sha512-AAAA}

snapshots:

  '@tupik/app@2.0.0(extra@1.0.0)(host@1.0.0)':
    dependencies:
      '@tupik/core': 2.0.0
      alias: a_b@1.0.0(a-b@1.0.0)
      host: 1.0.0
    optionalDependencies:
      extra: 1.0.0

  '@tupik/core@2.0.0': {}

  a-b@1.0.0: {}

  a_b@1.0.0(a-b@1.0.0):
    dependencies:
      a-b: 1.0.0

  extra@1.0.0: {}

  host@1.0.0: {}
`;
  write('pnpm-lock.yaml', lockfile);
  const build = (options) => buildSbom({ root, created, commit: undefined, warn: () => {}, ...options });

  it('resolves aliases, peers and ids that differ only in punctuation', () => {
    const doc = build();
    const alias = idOf(doc, 'a_b', '1.0.0');
    assert.notEqual(alias, idOf(doc, 'a-b', '1.0.0'));
    assert.ok(has(doc, idOf(doc, '@tupik/app', '2.0.0'), 'DEPENDS_ON', alias));
    assert.ok(has(doc, alias, 'DEPENDS_ON', idOf(doc, 'a-b', '1.0.0')));
  });

  it('keeps the peers in the snapshot of an installed published package out of its own dependencies', () => {
    const doc = build();
    const app = idOf(doc, '@tupik/app', '2.0.0');
    const related = doc.relationships
      .filter((r) => r.spdxElementId === app || (r.relatedSpdxElement === app && r.relationshipType.endsWith('_DEPENDENCY_OF')))
      .map((r) => `${r.spdxElementId} ${r.relationshipType} ${r.relatedSpdxElement}`);
    const [core, alias, host, extra] = ['@tupik/core@2.0.0', 'a_b@1.0.0', 'host@1.0.0', 'extra@1.0.0'].map((key) =>
      idOf(doc, key.slice(0, key.lastIndexOf('@')), key.slice(key.lastIndexOf('@') + 1)),
    );
    const root = idOf(doc, 'fixture', '2.0.0');
    assert.deepEqual(related.sort(), [
      `${app} DEPENDS_ON ${core}`,
      `${app} DEPENDS_ON ${alias}`,
      `${app} DEV_DEPENDENCY_OF ${root}`,
      `${host} PROVIDED_DEPENDENCY_OF ${app}`,
      `${extra} PROVIDED_DEPENDENCY_OF ${app}`,
    ].sort());
  });

  it('keeps the dependencies of a workspace package from its installed snapshot out of the workspace package', () => {
    // The site installs the same @tupik/app@2.0.0 as the workspace, but its snapshot resolves an older @tupik/core.
    // The workspace importer says @tupik/app depends on @tupik/core@2.0.0, so the snapshot must not add a second edge.
    write('pnpm-lock.yaml', lockfile
      .replace("  '@tupik/core@2.0.0':\n", "  '@tupik/core@1.9.0':\n    resolution: {integrity: sha512-AAAA}\n\n  '@tupik/core@2.0.0':\n")
      .replace("      '@tupik/core': 2.0.0\n", "      '@tupik/core': 1.9.0\n")
      .replace("  '@tupik/core@2.0.0': {}\n", "  '@tupik/core@1.9.0': {}\n\n  '@tupik/core@2.0.0': {}\n"));
    const doc = build();
    write('pnpm-lock.yaml', lockfile);
    const app = idOf(doc, '@tupik/app', '2.0.0');
    const core = idOf(doc, '@tupik/core', '2.0.0');
    const olderCore = idOf(doc, '@tupik/core', '1.9.0');
    const targets = doc.relationships.filter((r) => r.spdxElementId === app && r.relationshipType === 'DEPENDS_ON');
    const names = targets.map((r) => doc.packages.find((pkg) => pkg.SPDXID === r.relatedSpdxElement).name);
    assert.deepEqual(names.sort(), ['@tupik/core', 'a_b']);
    assert.ok(has(doc, app, 'DEPENDS_ON', core));
    assert.ok(olderCore);
    assert.ok(!has(doc, app, 'DEPENDS_ON', olderCore));
  });

  it('keeps a resolved peer of a third party as its dependency', () => {
    // a_b has the same peer as @tupik/app.
    write('pnpm-lock.yaml', lockfile
      .replace('  a_b@1.0.0:\n    resolution: {integrity: sha512-AAAA}\n', '$&    peerDependencies:\n      host: ^1.0.0\n')
      .replace('      a-b: 1.0.0\n', '$&      host: 1.0.0\n'));
    const doc = build();
    write('pnpm-lock.yaml', lockfile);
    const [alias, host] = [idOf(doc, 'a_b', '1.0.0'), idOf(doc, 'host', '1.0.0')];
    assert.ok(has(doc, alias, 'DEPENDS_ON', host));
    assert.ok(!has(doc, host, 'PROVIDED_DEPENDENCY_OF', alias));
  });

  it('reads the peers of another version of a published package from the lockfile', () => {
    // The site installs 1.9.0, which still had `extra` as a plain dependency; the workspace is at 2.0.0.
    write('pnpm-lock.yaml', lockfile
      .replace('version: 2.0.0(extra@1.0.0)(host@1.0.0)', 'version: 1.9.0(host@1.0.0)')
      .replace("  '@tupik/app@2.0.0':\n    resolution: {integrity: sha512-AAAA}\n", "  '@tupik/app@1.9.0':\n    resolution: {integrity: sha512-AAAA}\n    peerDependencies:\n      host: ^1.0.0\n")
      .replace("'@tupik/app@2.0.0(extra@1.0.0)(host@1.0.0)':", "'@tupik/app@1.9.0(host@1.0.0)':")
      .replace('      host: 1.0.0\n    optionalDependencies:\n      extra: 1.0.0\n', '      extra: 1.0.0\n      host: 1.0.0\n'));
    const doc = build();
    write('pnpm-lock.yaml', lockfile);
    const [app, host, extra] = [idOf(doc, '@tupik/app', '1.9.0'), idOf(doc, 'host', '1.0.0'), idOf(doc, 'extra', '1.0.0')];
    assert.ok(has(doc, host, 'PROVIDED_DEPENDENCY_OF', app));
    assert.ok(!has(doc, app, 'DEPENDS_ON', host));
    assert.ok(has(doc, app, 'DEPENDS_ON', extra), 'the manifest of 2.0.0 does not speak for 1.9.0');
    assert.ok(has(doc, extra, 'PROVIDED_DEPENDENCY_OF', idOf(doc, '@tupik/app', '2.0.0')));
  });

  it('relates a peer that is also a dependency of the package once, as provided', () => {
    const manifest = JSON.parse(readFileSync(join(root, 'packages/app/package.json'), 'utf8'));
    write('packages/app/package.json', { ...manifest, dependencies: { ...manifest.dependencies, host: '^1.0.0' } });
    // pnpm writes `host` in the dependencies of the importer, and in the snapshot of the installed package as before.
    const entry = '      host:\n        specifier: ^1.0.0\n        version: 1.0.0\n';
    write('pnpm-lock.yaml', lockfile.replace(entry, '').replace('    devDependencies:\n', `${entry}$&`));
    const doc = build();
    write('packages/app/package.json', manifest);
    write('pnpm-lock.yaml', lockfile);
    const [app, host] = [idOf(doc, '@tupik/app', '2.0.0'), idOf(doc, 'host', '1.0.0')];
    const types = doc.relationships
      .filter((r) => [r.spdxElementId, r.relatedSpdxElement].sort().join() === [app, host].sort().join())
      .map((r) => r.relationshipType);
    assert.deepEqual(types, ['PROVIDED_DEPENDENCY_OF']);
  });

  it('leaves out a package that was never released', () => assert.equal(idOf(build(), '@tupik/new', '0.0.0'), undefined));

  it('reports a license that is not an SPDX id and does not assert it', () => {
    const warnings = [];
    const doc = build({ warn: (message) => warnings.push(message) });
    assert.equal(doc.packages.find((pkg) => pkg.name === 'a_b').licenseDeclared, 'NOASSERTION');
    assert.equal(warnings.length, 1);
    assert.match(warnings[0], /a_b@1\.0\.0 has an unknown license/);
  });

  it('puts the commit in the namespace, or a digest of the content without one', () => {
    assert.equal(build({ commit: 'abc' }).documentNamespace, 'https://tupik.org/spdx/tupik-2.0.0-abc');
    assert.match(build().documentNamespace, /^https:\/\/tupik\.org\/spdx\/tupik-2\.0\.0-[0-9a-f]{40}$/);
    assert.equal(build().documentNamespace, build().documentNamespace);
  });

  it('refuses a lockfile that is behind the manifests', () => {
    write('pnpm-lock.yaml', lockfile.replace(/ {6}alias:\n.*\n.*\n/, ''));
    assert.throws(() => build(), /packages\/app has no alias/);
    write('pnpm-lock.yaml', lockfile);
  });
});

it('accepts only expressions of known SPDX ids', () => {
  assert.equal(licenseExpression('(MIT OR Apache-2.0)'), '(MIT OR Apache-2.0)');
  for (const license of ['BSD', 'UNLICENSED', 'SEE LICENSE IN LICENSE', '', { type: 'MIT' }, undefined]) {
    assert.equal(licenseExpression(license), undefined);
  }
});

describe('the command', () => {
  const env = { ...process.env, SOURCE_DATE_EPOCH: '1767323045' };

  it('writes --out with --version, byte for byte the same on every run', () => {
    const files = ['one/sbom.json', 'two/sbom.json'].map((file) => join(work, file));
    for (const file of files) execFileSync(process.execPath, [SCRIPT, '--out', file, '--version', '9.8.7-rc.1'], { cwd: work, env });
    const [one, two] = files.map((file) => readFileSync(file, 'utf8'));
    assert.equal(one, two);
    const doc = JSON.parse(one);
    assert.equal(doc.name, 'tupik-9.8.7-rc.1');
    assert.match(doc.documentNamespace, /\/tupik-9\.8\.7-rc\.1-/);
    assert.equal(doc.creationInfo.created, '2026-01-02T03:04:05Z');
    const core = manifests.find((manifest) => manifest.name === '@tupik/core');
    assert.ok(idOf(doc, core.name, core.version), '--version names the document, not the packages');
  });

  it('writes sbom.spdx.json with the version of the core by default', () => {
    execFileSync(process.execPath, [SCRIPT], { cwd: work, env });
    const core = manifests.find((manifest) => manifest.name === '@tupik/core');
    assert.equal(JSON.parse(readFileSync(join(work, 'sbom.spdx.json'), 'utf8')).name, `tupik-${core.version}`);
  });

  it('fails on an unknown option and on an invalid version', () => {
    for (const args of [['--output', 'x'], ['--version', 'latest']]) {
      const result = spawnSync(process.execPath, [SCRIPT, ...args], { cwd: work, encoding: 'utf8' });
      assert.equal(result.status, 1, args.join(' '));
      assert.notEqual(result.stderr, '');
    }
  });
});
