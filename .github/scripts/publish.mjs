#!/usr/bin/env node
// Publishes every publishable package whose current version is not on npm yet.
//
//   node .github/scripts/publish.mjs --check     prints "pending=true|false" (for $GITHUB_OUTPUT)
//   node .github/scripts/publish.mjs --publish   packs with pnpm, publishes the tarballs with npm
//
// Why not `changeset publish`: in a pnpm workspace it shells out to `pnpm publish`, and pnpm 9 does not
// speak npm Trusted Publishing (OIDC). `pnpm pack` still rewrites `workspace:^` to real ranges; `npm publish`
// of the tarball then authenticates through OIDC and attaches provenance. Idempotent: a rerun after a
// partial failure publishes only what is still missing.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..', '..');
const mode = process.argv[2];
if (mode !== '--check' && mode !== '--publish') {
  console.error('usage: publish.mjs --check | --publish');
  process.exit(2);
}

function run(cmd, args, opts = {}) {
  return execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], ...opts }).trim();
}

function isPublished(name, version) {
  try {
    return run('npm', ['view', `${name}@${version}`, 'version'], { stdio: ['ignore', 'pipe', 'pipe'] }) === version;
  } catch (error) {
    // E404: the package does not exist yet. Anything else (network, registry down) must stop the release.
    if (String(error.stderr ?? '').includes('E404')) return false;
    throw error;
  }
}

const packagesDir = join(root, 'packages');
const packages = readdirSync(packagesDir)
  .map((dir) => ({ dir: join(packagesDir, dir), file: join(packagesDir, dir, 'package.json') }))
  .filter((p) => existsSync(p.file))
  .map((p) => ({ ...p, json: JSON.parse(readFileSync(p.file, 'utf8')) }))
  .filter((p) => p.json.private !== true)
  // @tupik/core first: everything else depends on it.
  .sort((a, b) => (a.json.name === '@tupik/core' ? -1 : b.json.name === '@tupik/core' ? 1 : a.json.name.localeCompare(b.json.name)));

// 0.0.0 is the placeholder of a package that has never been released (the UI family until its first changeset
// versions it): it stays out of the pending set, so main is not red before that first release.
const UNRELEASED = '0.0.0';
const pending = packages.filter((p) => p.json.version !== UNRELEASED && !isPublished(p.json.name, p.json.version));

if (mode === '--check') {
  for (const p of pending) console.error(`unpublished: ${p.json.name}@${p.json.version}`);
  console.log(`pending=${pending.length > 0}`);
  process.exit(0);
}

if (pending.length === 0) {
  console.log('Nothing to publish: every package version is already on npm.');
  process.exit(0);
}

const out = join(process.env.RUNNER_TEMP ?? tmpdir(), 'tupik-release-tarballs');
mkdirSync(out, { recursive: true });
// One failure (typically a brand-new package that has no trusted publisher yet, so its first version has to be
// published by hand) must not hold back the others: publish the rest, then fail listing what is missing.
const failed = [];
for (const p of pending) {
  const { name, version } = p.json;
  try {
    run('pnpm', ['pack', '--pack-destination', out], { cwd: p.dir, stdio: ['ignore', 'pipe', 'inherit'] });
    const tarball = join(out, `${name.replace(/^@/, '').replace('/', '-')}-${version}.tgz`);
    if (!existsSync(tarball)) throw new Error(`pnpm pack did not produce ${tarball}`);
    console.log(`Publishing ${name}@${version}`);
    execFileSync('npm', ['publish', tarball, '--access', 'public', '--provenance'], { stdio: 'inherit' });
  } catch {
    console.error(`::error::${name}@${version} was not published (a new package needs its first publish by hand, see docs/RELEASING.md)`);
    failed.push(`${name}@${version}`);
  }
}
console.log(`Published ${pending.length - failed.length} of ${pending.length} package(s).`);
if (failed.length > 0) {
  console.error(`Not published: ${failed.join(', ')}`);
  process.exit(1);
}
