#!/usr/bin/env node
// `version` command of the "Version Packages" pull request (release.yml): runs `changeset version`, then
// copies the new lockstep version into create-tupik's VERSION (src/cli.ts) and TUPIK_RANGE
// (src/templates.ts), which its tests assert, and into the site's VERSION (apps/docs/src/data/site.ts). The pages
// starter's PAGES_RANGE and UI_RANGE follow @tupik/pages and the UI lockstep group the same way. changesets/action runs commands without a shell, hence a script.
//   --sync-only   skip `changeset version` (used to test the rewrite)
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..', '..');
if (!process.argv.includes('--sync-only')) {
  // The site installs the published @tupik/* from npm: `changeset version` would point it at versions this
  // release has not published yet, which no lockfile can resolve. It moves to them in its own pull request.
  const docsManifest = join(root, 'apps', 'docs', 'package.json');
  const docsBefore = readFileSync(docsManifest, 'utf8');
  execFileSync('pnpm', ['exec', 'changeset', 'version'], { cwd: root, stdio: 'inherit' });
  writeFileSync(docsManifest, docsBefore);
}

const versionOf = (dir) => JSON.parse(readFileSync(join(root, 'packages', dir, 'package.json'), 'utf8')).version;
const version = versionOf('create-tupik');

function replace(file, pattern, value) {
  const path = join(root, file);
  const before = readFileSync(path, 'utf8');
  if (!pattern.test(before)) throw new Error(`${file}: pattern ${pattern} not found`);
  writeFileSync(path, before.replace(pattern, value));
}

replace('packages/create-tupik/src/cli.ts', /export const VERSION = '[^']*';/, `export const VERSION = '${version}';`);
replace('packages/create-tupik/src/templates.ts', /export const TUPIK_RANGE = '[^']*';/, `export const TUPIK_RANGE = '^${version}';`);
replace('apps/docs/src/data/site.ts', /export const VERSION = '[^']*';/, `export const VERSION = '${version}';`);
const starter = 'packages/create-tupik/src/pages-starter/index.ts';
replace(starter, /export const PAGES_RANGE = '[^']*';/, `export const PAGES_RANGE = '^${versionOf('pages')}';`);
replace(starter, /export const UI_RANGE = '[^']*';/, `export const UI_RANGE = '^${versionOf('ui')}';`);
console.log(`create-tupik VERSION, TUPIK_RANGE and the site VERSION set to ${version}`);
// Templates use the published ranges, so regenerate them after the version rewrite. The script builds
// create-tupik first, which is why it sees the new VERSION.
execFileSync('node', ['scripts/templates/sync.mjs'], { cwd: root, stdio: 'inherit' });
console.log('templates regenerated');
