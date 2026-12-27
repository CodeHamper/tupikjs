import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import {
  changelogSection,
  coveredLines,
  groupPackages,
  meaningfulChanges,
  planRelease,
  runRelease,
} from './github-releases.mjs';

const packages = [
  { name: '@tupik/core', version: '1.7.0', dir: 'core' },
  { name: '@tupik/middleware', version: '1.7.0', dir: 'middleware' },
  { name: '@tupik/uws', version: '1.7.0', dir: 'uws' },
  { name: '@tupik/pages', version: '0.8.0', dir: 'pages' },
  { name: '@tupik/ui', version: '0.2.0', dir: 'ui' },
  { name: '@tupik/ui-motion', version: '0.2.0', dir: 'ui-motion' },
];

const changelogs = {
  '@tupik/core': '# @tupik/core\n\n## 1.7.0\n\nNo changes in this release.\n\n## 1.6.0\n\n- old note\n',
  '@tupik/middleware': [
    '# @tupik/middleware',
    '',
    '## 1.7.0',
    '',
    '### Minor Changes',
    '',
    '- ef9f4a2: `idempotency` takes a `header` option.',
    '  ',
    '  - The name is matched case-insensitively.',
    '',
    '### Patch Changes',
    '',
    '- @tupik/core@1.7.0',
    '',
    '## 1.6.0',
    '',
    '- older',
    '',
  ].join('\n'),
  '@tupik/uws': '# @tupik/uws\n\n## 1.7.0\n\n### Patch Changes\n\n- Updated dependencies [ef9f4a2]\n  - @tupik/core@1.7.0\n',
  '@tupik/pages': '# @tupik/pages\n\n## 0.8.0\n\n### Minor Changes\n\n- d2ade24: `Image` takes a ready `srcset`.\n',
  '@tupik/ui': '# @tupik/ui\n\n## 0.2.0\n\n### Minor Changes\n\n- 20f4d9a: Readability defaults.\n',
  '@tupik/ui-motion': '# @tupik/ui-motion\n\n## 0.2.0\n\n### Patch Changes\n\n- 4b4662c: Write build outputs atomically.\n',
};

const readChangelog = (pkg) => changelogs[pkg.name] ?? '';

test('groupPackages separates the core, pages and UI lines and keeps lockstep versions', () => {
  const lines = groupPackages(packages);
  assert.deepEqual(
    lines.map((line) => ({ key: line.key, version: line.version, tag: line.tag, names: line.packages.map((p) => p.name) })),
    [
      { key: 'core', version: '1.7.0', tag: '@tupik/core@1.7.0', names: ['@tupik/core', '@tupik/middleware', '@tupik/uws'] },
      { key: 'pages', version: '0.8.0', tag: '@tupik/pages@0.8.0', names: ['@tupik/pages'] },
      { key: 'ui', version: '0.2.0', tag: '@tupik/ui@0.2.0', names: ['@tupik/ui', '@tupik/ui-motion'] },
    ],
  );
  assert.throws(
    () => groupPackages([...packages, { name: '@tupik/node', version: '1.6.0', dir: 'node' }]),
    /mixed versions/,
  );
});

test('changelogSection finds only the requested version section', () => {
  assert.equal(changelogSection(changelogs['@tupik/pages'], '0.8.0'), '### Minor Changes\n\n- d2ade24: `Image` takes a ready `srcset`.');
  assert.equal(changelogSection(changelogs['@tupik/core'], '9.9.9'), '');
});

test('meaningfulChanges drops dependency-only entries and empty headings', () => {
  const middleware = meaningfulChanges(changelogSection(changelogs['@tupik/middleware'], '1.7.0'));
  assert.match(middleware, /^### Minor Changes/);
  assert.match(middleware, /idempotency/);
  assert.match(middleware, /matched case-insensitively/);
  assert.doesNotMatch(middleware, /Patch Changes|@tupik\/core@1\.7\.0/);
  assert.equal(meaningfulChanges(changelogSection(changelogs['@tupik/core'], '1.7.0')), '');
  assert.equal(meaningfulChanges(changelogSection(changelogs['@tupik/uws'], '1.7.0')), '');
});

test('planRelease creates one release for the whole uncovered train, anchored on the core tag', () => {
  const plan = planRelease({ packages, releases: [], readChangelog });
  assert.equal(plan.tag, '@tupik/core@1.7.0');
  assert.equal(plan.name, 'Tupik 1.7.0 · Pages 0.8.0 · UI 0.2.0');
  assert.deepEqual(plan.lines, ['core@1.7.0', 'pages@0.8.0', 'ui@0.2.0']);
  assert.match(plan.body, /<!-- tupik-release:core@1\.7\.0 pages@0\.8\.0 ui@0\.2\.0 -->/);
  assert.match(plan.body, /## Core · 1\.7\.0/);
  assert.match(plan.body, /\[@tupik\/middleware\]\(https:\/\/www\.npmjs\.com\/package\/@tupik\/middleware\/v\/1\.7\.0\)/);
  assert.match(plan.body, /#### Minor Changes/);
  assert.match(plan.body, /## Pages · 0\.8\.0/);
  assert.match(plan.body, /\[@tupik\/pages\]\(https:\/\/www\.npmjs\.com\/package\/@tupik\/pages\/v\/0\.8\.0\)/);
  assert.match(plan.body, /\[@tupik\/ui-motion\]\(https:\/\/www\.npmjs\.com\/package\/@tupik\/ui-motion\/v\/0\.2\.0\)/);
  assert.doesNotMatch(plan.body, /### \[@tupik\/core\]/);
  assert.doesNotMatch(plan.body, /### \[@tupik\/uws\]/);
  assert.doesNotMatch(plan.body, /\n- @tupik\/core@1\.7\.0/);
});

test('planRelease is idempotent and anchors on pages or UI when core is already covered', () => {
  const allCovered = [{ body: '<!-- tupik-release:core@1.7.0 pages@0.8.0 ui@0.2.0 -->' }];
  assert.equal(planRelease({ packages, releases: allCovered, readChangelog }), null);

  const coreCovered = planRelease({
    packages,
    releases: [{ body: '<!-- tupik-release:core@1.7.0 -->' }],
    readChangelog,
  });
  assert.equal(coreCovered.tag, '@tupik/pages@0.8.0');
  assert.equal(coreCovered.name, 'Tupik Pages 0.8.0 · UI 0.2.0');
  assert.deepEqual(coreCovered.lines, ['pages@0.8.0', 'ui@0.2.0']);

  const onlyUi = planRelease({
    packages,
    releases: [{ body: '<!-- tupik-release:core@1.7.0 pages@0.8.0 -->' }],
    readChangelog,
  });
  assert.equal(onlyUi.tag, '@tupik/ui@0.2.0');
  assert.equal(onlyUi.name, 'Tupik UI 0.2.0');
  assert.deepEqual(onlyUi.lines, ['ui@0.2.0']);
  assert.equal(coveredLines([{ body: '<!-- tupik-release:core@1.7.0 -->' }, { body: null }]).has('core@1.7.0'), true);
});

test('@tupik/ui-native is a line of its own once it has a version, and is left out before that', () => {
  const at = (version) => [...packages, { name: '@tupik/ui-native', version, dir: 'ui-native' }];
  assert.deepEqual(groupPackages(at('0.0.0')).map((line) => line.key), ['core', 'pages', 'ui']);
  assert.deepEqual(groupPackages(at('0.1.0')).map((line) => line.tag), [
    '@tupik/core@1.7.0',
    '@tupik/pages@0.8.0',
    '@tupik/ui@0.2.0',
    '@tupik/ui-native@0.1.0',
  ]);
  const plan = planRelease({
    packages: at('0.1.0'),
    releases: [{ body: '<!-- tupik-release:core@1.7.0 pages@0.8.0 ui@0.2.0 -->' }],
    readChangelog,
  });
  assert.equal(plan.tag, '@tupik/ui-native@0.1.0');
  assert.equal(plan.name, 'Tupik UI Native 0.1.0');
  assert.deepEqual(plan.lines, ['ui-native@0.1.0']);
  assert.equal(planRelease({ packages: at('0.1.0'), releases: [], readChangelog }).name, 'Tupik 1.7.0 · Pages 0.8.0 · UI 0.2.0 · UI Native 0.1.0');
});

for (const { name, key, label } of [
  { name: '@tupik/ui-react', key: 'ui-react', label: 'UI React' },
  { name: '@tupik/postgres', key: 'postgres', label: 'Postgres' },
  { name: '@tupik/redis', key: 'redis', label: 'Redis' },
  { name: '@tupik/mobile', key: 'mobile', label: 'Mobile' },
  { name: '@tupik/mobile-updates', key: 'mobile-updates', label: 'Mobile Updates' },
]) {
  test(`${name} is a line of its own once it has a version, and does not mix with the core line`, () => {
    const at = (version) => [...packages, { name, version, dir: key }];
    assert.deepEqual(groupPackages(at('0.0.0')).map((line) => line.key), ['core', 'pages', 'ui']);
    const lines = groupPackages(at('0.1.0'));
    assert.deepEqual(lines.map((line) => line.key), ['core', 'pages', 'ui', key]);
    assert.equal(lines[0].packages.some((pkg) => pkg.name === name), false);
    const plan = planRelease({
      packages: at('0.1.0'),
      releases: [{ body: '<!-- tupik-release:core@1.7.0 pages@0.8.0 ui@0.2.0 -->' }],
      readChangelog,
    });
    assert.equal(plan.tag, `${name}@0.1.0`);
    assert.equal(plan.name, `Tupik ${label} 0.1.0`);
    assert.deepEqual(plan.lines, [`${key}@0.1.0`]);
    assert.equal(planRelease({ packages: at('0.1.0'), releases: [], readChangelog }).name, `Tupik 1.7.0 · Pages 0.8.0 · UI 0.2.0 · ${label} 0.1.0`);
  });
}

test('runRelease lists releases, creates the missing train and is idempotent on a rerun', async () => {
  const root = await mkdtemp(join(tmpdir(), 'tupik-releases-'));
  try {
    for (const pkg of packages) {
      const dir = join(root, 'packages', pkg.dir);
      await mkdir(dir, { recursive: true });
      await writeFile(join(dir, 'package.json'), JSON.stringify({ name: pkg.name, version: pkg.version }));
      await writeFile(join(dir, 'CHANGELOG.md'), changelogs[pkg.name]);
    }
    const created = [];
    let existing = [];
    const fetchImpl = async (url, init) => {
      if (init.method === 'GET') return new Response(JSON.stringify(existing), { status: 200 });
      created.push({ url: String(url), payload: JSON.parse(init.body), headers: init.headers });
      existing = [{ body: JSON.parse(init.body).body, tag_name: JSON.parse(init.body).tag_name }];
      return new Response(JSON.stringify({ html_url: 'https://github.com/CodeHamper/tupikjs/releases/tag/x' }), { status: 201 });
    };
    const logs = [];
    const result = await runRelease({
      repo: 'CodeHamper/tupikjs',
      token: 'test-token',
      root,
      fetchImpl,
      log: (line) => logs.push(line),
    });
    assert.equal(created.length, 1);
    assert.equal(created[0].url, 'https://api.github.com/repos/CodeHamper/tupikjs/releases');
    assert.equal(created[0].headers.authorization, 'Bearer test-token');
    assert.deepEqual(
      {
        tag_name: created[0].payload.tag_name,
        name: created[0].payload.name,
        draft: created[0].payload.draft,
        prerelease: created[0].payload.prerelease,
        make_latest: created[0].payload.make_latest,
      },
      {
        tag_name: '@tupik/core@1.7.0',
        name: 'Tupik 1.7.0 · Pages 0.8.0 · UI 0.2.0',
        draft: false,
        prerelease: false,
        make_latest: 'true',
      },
    );
    assert.match(result.html_url, /releases\/tag\/x/);
    assert.match(logs[0], /created .*Tupik 1\.7\.0/);

    const again = await runRelease({ repo: 'CodeHamper/tupikjs', token: 'test-token', root, fetchImpl, log: () => {} });
    assert.equal(again, null);
    assert.equal(created.length, 1);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
