#!/usr/bin/env node
// `version` command of the "Version Packages" pull request (release.yml): runs `changeset version`, then
// copies the new lockstep version into create-tupik's VERSION (src/cli.ts) and TUPIK_RANGE
// (src/templates.ts), which its tests assert. changesets/action runs commands without a shell, hence a script.
//   --sync-only   skip `changeset version` (used to test the rewrite)
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..', '..');
if (!process.argv.includes('--sync-only')) {
  execFileSync('pnpm', ['exec', 'changeset', 'version'], { cwd: root, stdio: 'inherit' });
}

const pkgDir = join(root, 'packages', 'create-tupik');
const { version } = JSON.parse(readFileSync(join(pkgDir, 'package.json'), 'utf8'));

function replace(file, pattern, value) {
  const path = join(pkgDir, file);
  const before = readFileSync(path, 'utf8');
  if (!pattern.test(before)) throw new Error(`${file}: pattern ${pattern} not found`);
  writeFileSync(path, before.replace(pattern, value));
}

replace('src/cli.ts', /export const VERSION = '[^']*';/, `export const VERSION = '${version}';`);
replace('src/templates.ts', /export const TUPIK_RANGE = '[^']*';/, `export const TUPIK_RANGE = '^${version}';`);
console.log(`create-tupik VERSION and TUPIK_RANGE set to ${version}`);
