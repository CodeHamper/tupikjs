#!/usr/bin/env node
// CI only: points a template at the @tupik/* tarballs packed from this commit, so the templates job checks
// the code being released. The published ranges (^next version) do not exist on npm until the release runs.
// The committed package-lock.json points at those registry versions, so it is replaced by one resolved against the
// local tarballs, which the job then installs with `npm ci`.
//   node scripts/templates/use-local-packs.mjs <template dir> <packs dir>
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const [templateDir, packsDir] = process.argv.slice(2).map((path) => resolve(path));
if (!templateDir || !packsDir) throw new Error('usage: use-local-packs.mjs <template dir> <packs dir>');

const local = new Map();
for (const file of readdirSync(packsDir).filter((name) => name.endsWith('.tgz'))) {
  const tarball = join(packsDir, file);
  // pnpm pack names scoped tarballs scope-name-version.tgz; the manifest name comes from the file instead of
  // guessing: tupik-core-1.5.3.tgz -> @tupik/core, create-tupik-1.5.3.tgz -> create-tupik.
  const base = file.replace(/-\d+\.\d+\.\d+(?:-[\w.]+)?\.tgz$/, '');
  const name = base.startsWith('tupik-') ? `@tupik/${base.slice('tupik-'.length)}` : base;
  local.set(name, `file:${tarball}`);
}

const manifestPath = join(templateDir, 'package.json');
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
// A direct dependency must carry the same spec as its override, or npm refuses the install.
for (const field of ['dependencies', 'devDependencies']) {
  for (const name of Object.keys(manifest[field] ?? {})) {
    if (local.has(name)) manifest[field][name] = local.get(name);
  }
}
manifest.overrides = { ...manifest.overrides, ...Object.fromEntries(local) };
writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`${manifestPath}: ${local.size} @tupik packages from ${packsDir}`);
rmSync(join(templateDir, 'package-lock.json'), { force: true });
execFileSync('npm', ['install', '--package-lock-only', '--ignore-scripts', '--no-audit', '--no-fund'], { cwd: templateDir, stdio: 'inherit' });
console.log(`${join(templateDir, 'package-lock.json')}: resolved against the local packages`);
