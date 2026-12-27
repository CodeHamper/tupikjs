#!/usr/bin/env node
// Creates one GitHub Release per release train after a publish. A train is every package line that got a new
// version and has no GitHub Release yet: the core fixed group (`@tupik/core` line), `@tupik/pages`, the UI fixed
// group (`@tupik/ui` line), `@tupik/ui-native`, `@tupik/ui-react`, `@tupik/postgres`, `@tupik/redis`, `@tupik/mobile` and `@tupik/mobile-updates`. The release is anchored on the tag of the first uncovered line in that order;
// notes come from each package's CHANGELOG.md section for the version being released, ignoring entries that only
// list dependency bumps. A marker comment in the body makes the script idempotent: a rerun or a manual dispatch
// creates only the lines not covered by an existing release.
//
//   GITHUB_REPOSITORY=CodeHamper/tupikjs GITHUB_TOKEN=... node .github/scripts/github-releases.mjs
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(import.meta.dirname, '..', '..');
const API = 'https://api.github.com';

/** The independently versioned lines, in anchor priority order. A line is skipped until its first version (0.0.0). */
export const LINES = [
  { key: 'core', label: 'Core', lead: '@tupik/core' },
  { key: 'pages', label: 'Pages', lead: '@tupik/pages' },
  { key: 'ui', label: 'UI', lead: '@tupik/ui' },
  { key: 'ui-native', label: 'UI Native', lead: '@tupik/ui-native' },
  { key: 'ui-react', label: 'UI React', lead: '@tupik/ui-react' },
  { key: 'postgres', label: 'Postgres', lead: '@tupik/postgres' },
  { key: 'redis', label: 'Redis', lead: '@tupik/redis' },
  { key: 'mobile', label: 'Mobile', lead: '@tupik/mobile' },
  { key: 'mobile-updates', label: 'Mobile Updates', lead: '@tupik/mobile-updates' },
];

/** Lines of one package (`@tupik/<key>`) that may not have been released yet: then there is no line to plan. */
const OPTIONAL_LINES = new Set(['ui-native', 'ui-react', 'postgres', 'redis', 'mobile', 'mobile-updates']);

const UI_PACKAGES = new Set([
  '@tupik/ui',
  '@tupik/ui-motion',
  '@tupik/ui-charts',
  '@tupik/ui-icons',
  '@tupik/ui-blocks',
]);

/** Reads the publishable packages under packages/. */
export function readPackages(root = ROOT) {
  const dir = join(root, 'packages');
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => {
      const folder = join(dir, entry.name);
      const manifest = JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8'));
      if (manifest.private === true || typeof manifest.name !== 'string') return null;
      return {
        name: manifest.name,
        version: manifest.version,
        dir: entry.name,
        changelogPath: join(folder, 'CHANGELOG.md'),
      };
    })
    .filter((pkg) => pkg !== null)
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Version of a package that was never released (publish.mjs skips it too). */
const UNRELEASED = '0.0.0';

/** Groups packages into the lines above; each line is released in lockstep. */
export function groupPackages(packages) {
  const groups = { core: [], pages: [], ui: [], 'ui-native': [], 'ui-react': [], postgres: [], redis: [], mobile: [], 'mobile-updates': [] };
  for (const pkg of packages) {
    const own = pkg.name.replace('@tupik/', '');
    if (pkg.name === '@tupik/pages') groups.pages.push(pkg);
    else if (OPTIONAL_LINES.has(own)) {
      if (pkg.version !== UNRELEASED) groups[own].push(pkg);
    } else if (UI_PACKAGES.has(pkg.name)) groups.ui.push(pkg);
    else groups.core.push(pkg);
  }
  return LINES.filter(({ key }) => !OPTIONAL_LINES.has(key) || groups[key].length > 0).map(({ key, label, lead }) => {
    const list = groups[key];
    if (list.length === 0) throw new Error(`github-releases: no packages found for line ${key}`);
    const versions = new Set(list.map((pkg) => pkg.version));
    if (versions.size !== 1) {
      throw new Error(`github-releases: line ${key} has mixed versions (${[...versions].join(', ')})`);
    }
    const version = list[0].version;
    if (!list.some((pkg) => pkg.name === lead)) {
      throw new Error(`github-releases: line ${key} has no lead package ${lead}`);
    }
    return { key, label, version, tag: `${lead}@${version}`, packages: [...list].sort((a, b) => a.name.localeCompare(b.name)) };
  });
}

/** Returns the body of the `## <version>` section of a CHANGELOG.md, without its heading. */
export function changelogSection(markdown, version) {
  const lines = markdown.split(/\r?\n/);
  const start = lines.findIndex((line) => line.trim() === `## ${version}`);
  if (start === -1) return '';
  const body = [];
  for (let i = start + 1; i < lines.length; i += 1) {
    if (/^##\s/.test(lines[i])) break;
    body.push(lines[i]);
  }
  return body.join('\n').trim();
}

/**
 * Turns a changelog section into release notes: dependency-only bullets and the headings they leave empty are
 * removed; a section with no package-specific change (or just "No changes in this release.") returns ''.
 */
export function meaningfulChanges(section) {
  if (!section) return '';
  const kept = [];
  let skippingDependency = false;
  for (const line of section.split(/\r?\n/)) {
    if (/^- (?:@tupik\/[a-z0-9-]+|create-tupik)@/.test(line) || /^- Updated dependencies\b/.test(line)) {
      skippingDependency = true;
      continue;
    }
    if (skippingDependency) {
      if (/^(?: {2,}|\t)\S/.test(line) || line.trim() === '') continue;
      skippingDependency = false;
    }
    kept.push(line);
  }
  const text = kept.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  if (!text || text === 'No changes in this release.') return '';
  const parts = text.split(/^(### .*)$/m);
  const out = [];
  const preamble = parts[0].trim();
  if (preamble) out.push(preamble);
  for (let i = 1; i < parts.length; i += 2) {
    const heading = parts[i];
    const content = (parts[i + 1] ?? '').trim();
    if (content) out.push(`${heading}\n\n${content}`);
  }
  return out.join('\n\n').trim();
}

/** Package lines covered by existing releases, read from their `<!-- tupik-release:... -->` markers. */
export function coveredLines(releases) {
  const covered = new Set();
  for (const release of releases) {
    const body = typeof release?.body === 'string' ? release.body : '';
    for (const match of body.matchAll(/<!--\s*tupik-release:([^>]*?)\s*-->/g)) {
      for (const token of match[1].split(/\s+/)) if (token) covered.add(token);
    }
  }
  return covered;
}

/** `Tupik 1.7.0 · Pages 0.8.0 · UI 0.2.0`: the first line is part of the product name unless it is the core. */
function releaseName(lines) {
  const parts = lines.map(({ key, label, version }) => (key === 'core' ? version : `${label} ${version}`));
  return `Tupik ${parts.join(' · ')}`;
}

/**
 * Plans the next release train from the current packages and existing releases.
 * Returns `null` when every current line version is already covered.
 */
export function planRelease({ packages, releases, readChangelog = () => '' }) {
  const lines = groupPackages(packages);
  const covered = coveredLines(releases);
  const pending = lines.filter((line) => !covered.has(`${line.key}@${line.version}`));
  if (pending.length === 0) return null;
  const anchor = pending[0];
  const name = releaseName(pending);
  const marker = `<!-- tupik-release:${pending.map((line) => `${line.key}@${line.version}`).join(' ')} -->`;
  const sections = [];
  for (const line of pending) {
    const list = line.packages.map((pkg) => `\`${pkg.name}@${pkg.version}\``).join(', ');
    const intro = `## ${line.label} · ${line.version}\n\nPackages in this line: ${list}.`;
    const notes = [];
    for (const pkg of line.packages) {
      const section = meaningfulChanges(changelogSection(readChangelog(pkg) ?? '', line.version));
      if (!section) continue;
      const changelog = `https://github.com/${process.env.GITHUB_REPOSITORY ?? 'CodeHamper/tupikjs'}/blob/main/packages/${pkg.dir}/CHANGELOG.md`;
      const npm = `https://www.npmjs.com/package/${pkg.name}/v/${line.version}`;
      const heading = `### [${pkg.name}](${npm}) · [CHANGELOG](${changelog})`;
      const body = section.replace(/^### /gm, '#### ');
      notes.push(`${heading}\n\n${body}`);
    }
    sections.push([intro, ...notes].join('\n\n'));
  }
  const body = [
    marker,
    'Published to npm with provenance by the release workflow.',
    ...sections,
  ].join('\n\n');
  return { tag: anchor.tag, name, body, lines: pending.map((line) => `${line.key}@${line.version}`) };
}

async function call(repo, token, method, path, payload, fetchImpl = fetch) {
  const response = await fetchImpl(`${API}${path}`, {
    method,
    headers: {
      accept: 'application/vnd.github+json',
      authorization: `Bearer ${token}`,
      'user-agent': 'tupik-releases',
      'x-github-api-version': '2022-11-28',
      ...(payload === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(payload === undefined ? {} : { body: JSON.stringify(payload) }),
  });
  const text = await response.text();
  if (!response.ok) {
    throw new Error(`GitHub API ${method} ${path} answered ${response.status}: ${text.slice(0, 500)}`);
  }
  return text ? JSON.parse(text) : null;
}

/** Lists every release (paginated), plans the uncovered train and creates its GitHub Release. */
export async function runRelease({ repo, token, root = ROOT, fetchImpl = fetch, log = console.log }) {
  if (!repo) throw new Error('github-releases: GITHUB_REPOSITORY is required');
  if (!token) throw new Error('github-releases: GITHUB_TOKEN (or GH_TOKEN) is required');
  const packages = readPackages(root);
  const releases = [];
  for (let page = 1; ; page += 1) {
    const batch = await call(repo, token, 'GET', `/repos/${repo}/releases?per_page=100&page=${page}`, undefined, fetchImpl);
    releases.push(...batch);
    if (batch.length < 100) break;
  }
  const plan = planRelease({
    packages,
    releases,
    readChangelog: (pkg) => (existsSync(pkg.changelogPath) ? readFileSync(pkg.changelogPath, 'utf8') : ''),
  });
  if (!plan) {
    log('github-releases: nothing new: every current package line already has a GitHub Release.');
    return null;
  }
  const created = await call(
    repo,
    token,
    'POST',
    `/repos/${repo}/releases`,
    {
      tag_name: plan.tag,
      name: plan.name,
      body: plan.body,
      draft: false,
      prerelease: false,
      make_latest: 'true',
    },
    fetchImpl,
  );
  log(`github-releases: created ${created?.html_url ?? plan.tag} (${plan.name}).`);
  return created;
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1]);
if (isMain) {
  const token = process.env.GITHUB_TOKEN ?? process.env.GH_TOKEN ?? '';
  const repo = process.env.GITHUB_REPOSITORY ?? '';
  runRelease({ repo, token }).catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
