#!/usr/bin/env node
// `version` command of the "Version Packages" pull request (release.yml): runs `changeset version`, then
// copies the new lockstep version into create-tupik's VERSION (src/cli.ts) and TUPIK_RANGE
// (src/templates.ts), which its tests assert, and into the site's VERSION (apps/docs/src/data/site.ts). The pages
// starter's PAGES_RANGE and UI_RANGE follow @tupik/pages and the UI lockstep group the same way, and the
// mobile starter's MOBILE_RANGE and UI_NATIVE_RANGE follow @tupik/mobile and @tupik/ui-native. changesets/action runs commands without a shell, hence a script.
//   --sync-only   skip `changeset version` (used to test the rewrite)
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { CREATE_TUPIK_CLI, CREATE_TUPIK_TEMPLATES, MOBILE_STARTER, PAGES_STARTER } from './release-synced-files.mjs';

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

replace(CREATE_TUPIK_CLI, /export const VERSION = '[^']*';/, `export const VERSION = '${version}';`);
replace(CREATE_TUPIK_TEMPLATES, /export const TUPIK_RANGE = '[^']*';/, `export const TUPIK_RANGE = '^${version}';`);
replace('apps/docs/src/data/site.ts', /export const VERSION = '[^']*';/, `export const VERSION = '${version}';`);
replace(PAGES_STARTER, /export const PAGES_RANGE = '[^']*';/, `export const PAGES_RANGE = '^${versionOf('pages')}';`);
replace(PAGES_STARTER, /export const UI_RANGE = '[^']*';/, `export const UI_RANGE = '^${versionOf('ui')}';`);
replace(MOBILE_STARTER, /export const MOBILE_RANGE = '[^']*';/, `export const MOBILE_RANGE = '^${versionOf('mobile')}';`);
replace(MOBILE_STARTER, /export const UI_NATIVE_RANGE = '[^']*';/, `export const UI_NATIVE_RANGE = '^${versionOf('ui-native')}';`);
console.log(`create-tupik VERSION, TUPIK_RANGE and the site VERSION set to ${version}`);
// Templates use the published ranges, so regenerate them after the version rewrite. The script builds
// create-tupik first, which is why it sees the new VERSION.
execFileSync('node', ['scripts/templates/sync.mjs'], { cwd: root, stdio: 'inherit' });
console.log('templates regenerated');
// The Docker templates install with `npm ci`: their package-lock.json moves to the new versions too. The @tupik/*
// entries point at the registry tarballs this release publishes (no integrity hash), so the images build as soon
// as the publish finishes; the rest is resolved from the registry.
execFileSync('node', ['scripts/templates/lockfiles.mjs'], { cwd: root, stdio: 'inherit' });
console.log('template lockfiles regenerated');
// The UI manifest embeds the @tupik/ui version and its package files; keep the site's copy in step with the
// version bump so the release commit passes the manifest check.
execFileSync('node', ['scripts/build-ui-manifest.mjs'], { cwd: root, stdio: 'inherit' });
console.log('UI manifest regenerated');
