// Which Tupik a benchmark ran against. Every script in this folder prints `tupikLine()` with its results and puts
// `benchmarkEnvironment()` in the JSON it writes, so a number always comes with the version it was measured on.
//
// Plain ESM with no dependencies: it runs under node, under tsx and under bun, from any working directory.
import { spawnSync } from 'node:child_process';
import { readFileSync, realpathSync } from 'node:fs';
import { arch, platform } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** The repository root: the benchmarks measure the packages of this workspace, not the ones on npm. */
export const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

/** What `gitCommit` answers outside a git checkout. */
export const UNKNOWN_COMMIT = 'unknown';

/**
 * Versions of workspace packages, read from `packages/<name>/package.json`.
 * @param {readonly string[]} packages scoped names, in the order they are reported (`@tupik/core`)
 * @param {string} [root]
 * @returns {Record<string, string>}
 */
export function tupikVersions(packages, root = REPO_ROOT) {
  /** @type {Record<string, string>} */
  const versions = {};
  for (const name of packages) {
    const manifest = JSON.parse(readFileSync(join(root, 'packages', name.replace('@tupik/', ''), 'package.json'), 'utf8'));
    if (manifest.name !== name || typeof manifest.version !== 'string' || manifest.version === '') {
      throw new Error(`${name}: no version in the workspace package.json`);
    }
    versions[name] = manifest.version;
  }
  return versions;
}

function git(root, args) {
  const result = spawnSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  return result.error === undefined && result.status === 0 ? result.stdout.trim() : undefined;
}

/**
 * Short commit of the checkout, with `-dirty` when `packages/` differs from it (the commit alone would then name
 * code that was not the one measured). `unknown` without git, or when `root` is not the top of a checkout.
 * @param {string} [root]
 * @returns {string}
 */
export function gitCommit(root = REPO_ROOT) {
  const top = git(root, ['rev-parse', '--show-toplevel']);
  if (top === undefined || realpathSync(top) !== realpathSync(root)) return UNKNOWN_COMMIT;
  const commit = git(root, ['rev-parse', '--short=7', 'HEAD']);
  if (commit === undefined || commit === '') return UNKNOWN_COMMIT;
  return git(root, ['status', '--porcelain', '--', 'packages']) === '' ? commit : `${commit}-dirty`;
}

/**
 * The tested Tupik and where it ran, as data for the JSON reports.
 * @param {readonly string[]} packages
 * @param {string} [root]
 * @returns {{ tupik: Record<string, string>, commit: string, date: string, node: string, bun?: string, platform: string }}
 */
export function benchmarkEnvironment(packages, root = REPO_ROOT) {
  return {
    tupik: tupikVersions(packages, root),
    commit: gitCommit(root),
    date: new Date().toISOString(),
    node: process.version,
    // Bun reports the Node version it is compatible with in `process.version`; its own is what ran.
    ...(process.versions.bun === undefined ? {} : { bun: process.versions.bun }),
    platform: `${platform()} ${arch()}`,
  };
}

/**
 * One line for logs: `Tupik @tupik/core 1.12.0 · @tupik/node 1.12.0 · commit 2278b99 · Node v24.21.0`.
 * @param {{ tupik: Record<string, string>, commit: string, node: string, bun?: string }} environment
 * @returns {string}
 */
export function formatTupikLine({ tupik, commit, node, bun }) {
  const versions = Object.entries(tupik).map(([name, version]) => `${name} ${version}`);
  return `Tupik ${[...versions, `commit ${commit}`, bun === undefined ? `Node ${node}` : `Bun ${bun}`].join(' · ')}`;
}

/**
 * `formatTupikLine` of the current environment.
 * @param {readonly string[]} packages
 * @returns {string}
 */
export function tupikLine(packages) {
  return formatTupikLine(benchmarkEnvironment(packages));
}
