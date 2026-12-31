#!/usr/bin/env node
// `pnpm templates:lockfiles` writes templates/<slug>/package-lock.json for every template whose Dockerfile runs
// npm (the Docker deploy target on a runtime other than Bun), so the image installs with `npm ci` from a lockfile.
// `--check` (part of `pnpm templates:check`) reads the committed lockfiles and fails when one is missing or no
// longer matches its package.json and the workspace versions, or still resolves a version its package.json overrides
// (an `overrides` key such as `ws@>=8.0.0 <8.23.4`). It needs no network and no npm.
//
// The @tupik/* versions a template asks for reach npm only when the release that bumps them publishes, so the
// lockfile is resolved against stub tarballs of the workspace packages (their package.json only: the dependency
// graph is all npm needs). Their entries are then rewritten to the registry URL the release will publish, without
// an integrity hash (npm records the hash of the tarball it downloads). Every other entry comes from the registry.
// `pnpm templates:sync` keeps these files when it regenerates templates/; the version pull request runs this
// script after the sync (.github/scripts/version-packages.mjs), so the lockfiles follow every release.

import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TEMPLATES } from './templates.mjs';

const repoRoot = fileURLToPath(new URL('../..', import.meta.url));
const DEPENDENCY_FIELDS = ['dependencies', 'devDependencies'];
const STUB_FIELDS = ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies'];
const COPY_SKIPPED = new Set(['node_modules', 'dist', 'package-lock.json']);

/** Templates whose Dockerfile installs with npm: they carry a package-lock.json. */
export const LOCKED_TEMPLATES = TEMPLATES.filter((spec) => spec.deploy.includes('docker') && spec.runtime !== 'bun').map(
  (spec) => spec.slug,
);

/**
 * The registry tarball URL of a package version, as npm serves it: the file is named after the package name without
 * its scope (@tupik/core 1.0.0 -> .../@tupik/core/-/core-1.0.0.tgz), unlike the scope-name file `npm pack` writes.
 */
export function registryTarball(name, version) {
  const file = name.slice(name.lastIndexOf('/') + 1);
  return `https://registry.npmjs.org/${name}/-/${file}-${version}.tgz`;
}

/** The package name of a lockfile key: node_modules/a/node_modules/@s/b -> @s/b. */
function packageNameOf(key) {
  const marker = 'node_modules/';
  const index = key.lastIndexOf(marker);
  return index === -1 ? undefined : key.slice(index + marker.length);
}

/** Every publishable workspace package under packages/*, keyed by name, sorted. */
export function workspacePackages(root = repoRoot) {
  const found = new Map();
  for (const dir of readdirSync(join(root, 'packages')).sort()) {
    const path = join(root, 'packages', dir, 'package.json');
    if (!existsSync(path)) continue;
    const manifest = JSON.parse(readFileSync(path, 'utf8'));
    if (manifest.private === true || typeof manifest.name !== 'string') continue;
    found.set(manifest.name, manifest);
  }
  return new Map([...found.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
}

function sameRecord(actual, expected) {
  const a = actual ?? {};
  const e = expected ?? {};
  const keys = new Set([...Object.keys(a), ...Object.keys(e)]);
  for (const key of keys) if (a[key] !== e[key]) return false;
  return true;
}

/** The numeric x.y.z of a version string, or undefined when it is not one. */
function versionParts(version) {
  const match = /^(\d+)\.(\d+)\.(\d+)(?:[-+].*)?$/.exec(String(version));
  return match === null ? undefined : [Number(match[1]), Number(match[2]), Number(match[3])];
}

function compareVersions(a, b) {
  for (let i = 0; i < 3; i += 1) if (a[i] !== b[i]) return a[i] - b[i];
  return 0;
}

/**
 * The selector of an override key written as `name@<comparators>` (e.g. `ws@>=8.0.0 <8.23.4`): the package name and
 * a test that tells whether a version falls in the overridden range. Undefined for any other key shape.
 */
export function overrideSelector(key) {
  const at = key.indexOf('@', 1);
  if (at === -1) return undefined;
  const name = key.slice(0, at);
  const comparators = key.slice(at + 1).trim().split(/\s+/).map((part) => /^(>=|<=|>|<|=)?(\d+\.\d+\.\d+)$/.exec(part));
  if (comparators.length === 0 || comparators.some((match) => match === null)) return undefined;
  const tests = comparators.map((match) => {
    const operator = match[1] ?? '=';
    const bound = versionParts(match[2]);
    return (parts) => {
      const order = compareVersions(parts, bound);
      if (operator === '>=') return order >= 0;
      if (operator === '<=') return order <= 0;
      if (operator === '>') return order > 0;
      if (operator === '<') return order < 0;
      return order === 0;
    };
  });
  return {
    name,
    matches: (version) => {
      const parts = versionParts(version);
      return parts !== undefined && tests.every((test) => test(parts));
    },
  };
}

/**
 * Checks one template lockfile against its manifest and the workspace versions. Returns the problems found (empty
 * when the lockfile is valid). `lock` is the lockfile text or its parsed object; `versions` maps every workspace
 * package name to its current version.
 */
export function validateLockfile(slug, manifest, lock, versions) {
  const problems = [];
  const report = (message) => problems.push(`${slug}: ${message}`);
  let parsed = lock;
  if (typeof lock === 'string') {
    try {
      parsed = JSON.parse(lock);
    } catch (error) {
      report(`package-lock.json is not valid JSON (${error instanceof Error ? error.message : String(error)})`);
      return problems;
    }
  }
  if (parsed === null || typeof parsed !== 'object') {
    report('package-lock.json is not an object');
    return problems;
  }
  if (parsed.lockfileVersion !== 3) report(`lockfileVersion is ${parsed.lockfileVersion}, expected 3`);
  if (parsed.overrides !== undefined) report('the lockfile carries overrides');
  const packages = parsed.packages;
  if (packages === null || typeof packages !== 'object') {
    report('the lockfile has no packages map');
    return problems;
  }
  const rootEntry = packages[''];
  if (rootEntry === undefined) {
    report('the lockfile has no root package entry');
  } else {
    for (const field of DEPENDENCY_FIELDS) {
      if (!sameRecord(rootEntry[field], manifest[field])) report(`root ${field} differ from package.json`);
    }
    if (rootEntry.overrides !== undefined) report('the root package entry carries overrides');
  }
  for (const field of DEPENDENCY_FIELDS) {
    for (const name of Object.keys(manifest[field] ?? {})) {
      if (versions.has(name) && packages[`node_modules/${name}`] === undefined) report(`${name} is missing from the lockfile`);
    }
  }
  const selectors = Object.keys(manifest.overrides ?? {}).map(overrideSelector).filter((selector) => selector !== undefined);
  for (const [key, entry] of Object.entries(packages)) {
    if (key === '') continue;
    for (const selector of selectors) {
      if (packageNameOf(key) === selector.name && selector.matches(entry.version)) {
        report(`${key} is at ${entry.version}, which package.json overrides`);
      }
    }
    if (typeof entry.resolved === 'string' && entry.resolved.startsWith('file:')) report(`${key} resolves to a local file`);
    if (entry.link === true) report(`${key} is a link`);
    const name = packageNameOf(key);
    if (name === undefined || !versions.has(name)) continue;
    const version = versions.get(name);
    if (entry.version !== version) report(`${key} is at ${entry.version}, the workspace is at ${version}`);
    const expected = registryTarball(name, version);
    if (entry.resolved !== expected) report(`${key} resolves to ${entry.resolved}, expected ${expected}`);
    if (entry.integrity !== undefined) report(`${key} carries an integrity hash`);
  }
  return problems;
}

/** Checks the committed lockfiles of `slugs` under `root`; returns the problems found (empty when all are valid). */
export function checkLockfiles(root = repoRoot, slugs = LOCKED_TEMPLATES) {
  const versions = new Map([...workspacePackages(root)].map(([name, manifest]) => [name, manifest.version]));
  const problems = [];
  for (const slug of slugs) {
    const dir = join(root, 'templates', slug);
    const manifest = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
    const lockPath = join(dir, 'package-lock.json');
    if (!existsSync(lockPath)) {
      problems.push(`${slug}: package-lock.json is missing`);
      continue;
    }
    problems.push(...validateLockfile(slug, manifest, readFileSync(lockPath, 'utf8'), versions));
  }
  for (const slug of readdirSync(join(root, 'templates')).sort()) {
    if (!slugs.includes(slug) && existsSync(join(root, 'templates', slug, 'package-lock.json'))) {
      problems.push(`${slug}: has a package-lock.json but its Dockerfile does not install with npm`);
    }
  }
  return problems;
}

function check() {
  const problems = checkLockfiles();
  if (problems.length === 0) {
    console.log(`template lockfiles: ${LOCKED_TEMPLATES.length} up to date`);
    return;
  }
  for (const problem of problems) console.log(`template lockfiles: ${problem}`);
  console.log('template lockfiles: run `pnpm templates:lockfiles`');
  process.exitCode = 1;
}

const npm = (args, cwd) => execFileSync('npm', args, { cwd, stdio: ['ignore', 'pipe', 'inherit'], encoding: 'utf8' });

/** Packs a package.json-only stub of every workspace package; returns name -> absolute tarball path. */
function packStubs(workspace, work) {
  const tarballs = join(work, 'tarballs');
  mkdirSync(tarballs, { recursive: true });
  const packed = new Map();
  for (const [name, original] of workspace) {
    const stub = structuredClone(original);
    for (const field of STUB_FIELDS) {
      for (const [dependency, range] of Object.entries(stub[field] ?? {})) {
        if (typeof range !== 'string' || !range.startsWith('workspace:')) continue;
        const target = workspace.get(dependency);
        if (target === undefined) throw new Error(`${name}: ${dependency} is not a publishable workspace package`);
        stub[field][dependency] = `^${target.version}`;
      }
    }
    delete stub.scripts;
    const dir = join(work, 'stubs', name.replace('/', '__'));
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'package.json'), `${JSON.stringify(stub, null, 2)}\n`);
    const output = JSON.parse(npm(['pack', '--json', '--ignore-scripts', '--pack-destination', tarballs], dir));
    const file = output[0]?.filename;
    if (typeof file !== 'string') throw new Error(`${name}: npm pack reported no tarball`);
    packed.set(name, join(tarballs, basename(file)));
  }
  return packed;
}

function lockTemplate(slug, workspace, packed, work) {
  const source = join(repoRoot, 'templates', slug);
  const app = join(work, 'apps', slug);
  cpSync(source, app, { recursive: true, filter: (path) => !COPY_SKIPPED.has(basename(path)) || path === source });
  const manifest = JSON.parse(readFileSync(join(source, 'package.json'), 'utf8'));
  const local = structuredClone(manifest);
  for (const field of DEPENDENCY_FIELDS) {
    for (const name of Object.keys(local[field] ?? {})) {
      if (packed.has(name)) local[field][name] = `file:${packed.get(name)}`;
    }
  }
  // The template's own overrides (e.g. a patched transitive release) still apply; the stub tarballs are added on top.
  local.overrides = {
    ...(manifest.overrides ?? {}),
    ...Object.fromEntries([...packed].map(([name, tarball]) => [name, `file:${tarball}`])),
  };
  writeFileSync(join(app, 'package.json'), `${JSON.stringify(local, null, 2)}\n`);
  npm(['install', '--package-lock-only', '--ignore-scripts', '--no-audit', '--no-fund'], app);

  const lock = JSON.parse(readFileSync(join(app, 'package-lock.json'), 'utf8'));
  delete lock.overrides;
  const rootEntry = lock.packages[''];
  for (const field of DEPENDENCY_FIELDS) {
    if (manifest[field] === undefined) delete rootEntry[field];
    else rootEntry[field] = manifest[field];
  }
  delete rootEntry.overrides;
  for (const [key, entry] of Object.entries(lock.packages)) {
    const name = key === '' ? undefined : packageNameOf(key);
    if (name === undefined || !workspace.has(name)) continue;
    if (typeof entry.resolved !== 'string' || !entry.resolved.startsWith('file:')) {
      throw new Error(`${slug}: ${key} did not resolve to the workspace stub (${entry.resolved})`);
    }
    delete entry.integrity;
    delete entry.link;
    entry.resolved = registryTarball(name, entry.version);
  }
  const versions = new Map([...workspace].map(([name, pkg]) => [name, pkg.version]));
  const problems = validateLockfile(slug, manifest, lock, versions);
  if (problems.length > 0) throw new Error(problems.join('\n'));
  writeFileSync(join(source, 'package-lock.json'), `${JSON.stringify(lock, null, 2)}\n`);
  console.log(`templates/${slug}/package-lock.json: ${Object.keys(lock.packages).length - 1} packages`);
}

function generate() {
  const workspace = workspacePackages();
  const work = mkdtempSync(join(tmpdir(), 'tupik-lockfiles-'));
  try {
    const packed = packStubs(workspace, work);
    for (const slug of LOCKED_TEMPLATES) lockTemplate(slug, workspace, packed, work);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

if (process.argv[1] !== undefined && fileURLToPath(import.meta.url) === process.argv[1]) {
  if (process.argv.includes('--check')) check();
  else generate();
}
