#!/usr/bin/env node
// CI gate: a pull request that changes a publishable package under `packages/**` must name that package in
// the frontmatter of a `.changeset/*.md` the same pull request adds, edits or consumes. Every changed
// publishable package has to be covered; private packages, READMEs of the monorepo and other paths are not
// asked for one. Consuming (deleting) changesets is how `changeset version` release PRs look, so deletions
// count, and their frontmatter is read from the base ref. In such a release PR, the files the version script rewrites
// to follow another package's new version (.github/scripts/release-synced-files.mjs) do not ask for a changeset.
//
// Usage: node scripts/changeset-gate.mjs <base-ref>   (diffs <base-ref>...HEAD)
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { RELEASE_SYNCED_FILES } from '../.github/scripts/release-synced-files.mjs';

/**
 * Nomes de pacote do frontmatter de um changeset (`'@tupik/core': patch`). Sem frontmatter, nenhum.
 * @param {string} text conteúdo do arquivo
 * @returns {string[]}
 */
export function changesetPackages(text) {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return [];
  return match[1]
    .split(/\r?\n/)
    .map((line) => line.match(/^\s*["']?([^"':]+?)["']?\s*:\s*(?:major|minor|patch)\s*$/)?.[1])
    .filter((name) => name !== undefined);
}

/**
 * @param {readonly string[]} files repo-relative paths changed by the PR
 * @param {{ publicPackageOf?: (dir: string) => string | undefined, coveredPackages?: readonly string[], fixedGroups?: readonly (readonly string[])[], releasePr?: boolean, releaseSyncedFiles?: readonly string[] }} [options]
 *   publicPackageOf: npm name of a publishable package dir under packages/ (undefined when private or unknown).
 *   coveredPackages: names listed by the changesets the PR adds, edits or consumes.
 *   fixedGroups: `fixed` of .changeset/config.json. A package in a group moves with the rest of it (the release PR
 *   bumps them all), so naming one covers the whole group.
 *   releasePr: the PR consumes changesets (a "Version Packages" PR); then `releaseSyncedFiles` are not package changes.
 *   emptyChangeset: the PR adds or edits a changeset with no package names; tests-only package changes need no release.
 */
export function evaluateChangesetGate(
  files,
  { publicPackageOf = () => undefined, coveredPackages = [], fixedGroups = [], releasePr = false, releaseSyncedFiles = RELEASE_SYNCED_FILES, emptyChangeset = false } = {},
) {
  const synced = new Set(releasePr ? releaseSyncedFiles : []);
  const packageFiles = files.filter((f) => f.startsWith('packages/') && !synced.has(f));
  const changesets = files.filter(isChangeset);
  const covered = new Set(coveredPackages);
  for (const group of fixedGroups) if (group.some((name) => covered.has(name))) for (const name of group) covered.add(name);
  const touched = [...new Set(packageFiles.map((f) => f.split('/')[1]))];
  const uncovered = touched
    .filter((dir) => {
      const name = publicPackageOf(dir);
      if (name === undefined || covered.has(name)) return false;
      if (!emptyChangeset) return true;
      return !packageFiles.filter((f) => f.startsWith(`packages/${dir}/`)).every(isTestFile);
    })
    .map((dir) => publicPackageOf(dir));
  return { ok: uncovered.length === 0, packageFiles, changesets, uncovered };
}

/** Whether a changed file is a package test rather than shipped code. */
function isTestFile(file) {
  return /(?:^|\/)(?:test|tests|__tests__)\//.test(file) || /\.(?:test|spec)\.[cm]?[jt]sx?$/.test(file);
}

/** Nome npm de packages/<dir> quando o pacote é publicável; undefined para privado ou sem package.json. */
function publicPackageNameOf(dir) {
  const file = join('packages', dir, 'package.json');
  if (!existsSync(file)) return undefined;
  const manifest = JSON.parse(readFileSync(file, 'utf8'));
  return manifest.private === true ? undefined : manifest.name;
}

/** Grupos `fixed` da config do changesets (vazio sem config). */
function fixedGroupsOf(file) {
  return existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')).fixed ?? []) : [];
}

/** Um changeset (não o README da pasta). */
function isChangeset(file) {
  return /^\.changeset\/[^/]+\.md$/.test(file) && file !== '.changeset/README.md';
}

/** Pacotes nomeados pelos changesets que o PR toca; arquivos removidos são lidos do ref base. */
function coveredByChangesets(files, base) {
  return files
    .filter(isChangeset)
    .flatMap((file) => {
      const text = existsSync(file)
        ? readFileSync(file, 'utf8')
        : execFileSync('git', ['show', `${base}:${file}`], { encoding: 'utf8' });
      return changesetPackages(text);
    });
}

function main(argv) {
  const base = argv[0];
  if (base === undefined || base === '') {
    console.error('usage: changeset-gate <base-ref>');
    return 2;
  }
  // `--relative` keeps paths relative to the monorepo even if it is nested in a larger git repo.
  const out = execFileSync('git', ['diff', '--name-only', '--relative', `${base}...HEAD`], { encoding: 'utf8' });
  const files = out.split('\n').filter(Boolean);
  const emptyChangeset = files
    .filter(isChangeset)
    .some((file) => existsSync(file) && changesetPackages(readFileSync(file, 'utf8')).length === 0);
  const result = evaluateChangesetGate(files, {
    publicPackageOf: publicPackageNameOf,
    coveredPackages: coveredByChangesets(files, base),
    fixedGroups: fixedGroupsOf('.changeset/config.json'),
    releasePr: files.some((f) => isChangeset(f) && !existsSync(f)),
    emptyChangeset,
  });
  if (result.ok) {
    console.log(result.packageFiles.length === 0
      ? 'changeset gate: no changes under packages/ — no changeset required'
      : `changeset gate: ok (${result.changesets.join(', ') || 'no publishable package changed'})`);
    return 0;
  }
  console.error('changeset gate: this PR changes publishable packages without a changeset for them.');
  console.error(`Missing in the frontmatter of a .changeset/*.md: ${result.uncovered.join(', ')}`);
  console.error('Run `pnpm changeset` and commit the generated .changeset/*.md (see docs/RELEASING.md).');
  for (const f of result.packageFiles.slice(0, 20)) console.error('  ' + f);
  return 1;
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = main(process.argv.slice(2));
}
