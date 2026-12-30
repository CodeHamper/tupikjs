#!/usr/bin/env node
// Writes the SBOM of a release as SPDX 2.3 JSON: the publishable packages of packages/, every package resolved in
// pnpm-lock.yaml and the relationships between them (docs/RELEASING.md, "SBOM").
//
//   node scripts/generate-sbom.mjs [--out sbom.spdx.json] [--version 1.22.0]
//
// No dependencies: the lockfile is read by the small parser below, which refuses any syntax it does not know instead
// of skipping it. Licenses are not in the lockfile, they come from the installed manifests (node_modules/.pnpm), so run
// `pnpm install` first; a package that is not installed (a binary of another platform) gets NOASSERTION.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, posix, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { readPackages } from '../.github/scripts/github-releases.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const REPOSITORY = 'https://github.com/CodeHamper/tupikjs';
const REGISTRY = 'https://registry.npmjs.org';
const SUPPLIER = 'Organization: Tupik';
const NOASSERTION = 'NOASSERTION';
/** Version of a package that was never released (publish.mjs skips it too). */
const UNRELEASED = '0.0.0';
const SEMVER = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;

/** SPDX license ids accepted from a manifest. Anything else is reported and becomes NOASSERTION: add it here. */
const LICENSES = new Set([
  '0BSD', 'AFL-2.1', 'AGPL-3.0-only', 'AGPL-3.0-or-later', 'Apache-2.0', 'Artistic-2.0', 'BlueOak-1.0.0', 'BSD-2-Clause',
  'BSD-3-Clause', 'BSL-1.0', 'CC-BY-3.0', 'CC-BY-4.0', 'CC0-1.0', 'EPL-2.0', 'GPL-2.0-only', 'GPL-2.0-or-later',
  'GPL-3.0-only', 'GPL-3.0-or-later', 'ISC', 'LGPL-2.1-only', 'LGPL-2.1-or-later', 'LGPL-3.0-only', 'LGPL-3.0-or-later',
  'MIT', 'MIT-0', 'MPL-2.0', 'OFL-1.1', 'Python-2.0', 'Unicode-3.0', 'Unlicense', 'WTFPL', 'Zlib',
]);

const byCodePoint = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

function scalar(text, line) {
  if (text.startsWith("'")) {
    if (!/^'(?:[^']|'')*'$/.test(text)) throw new Error(`pnpm-lock.yaml:${line}: unsupported scalar ${text}`);
    return text.slice(1, -1).replaceAll("''", "'");
  }
  if (/^["&*!|>%@`[{]/.test(text)) throw new Error(`pnpm-lock.yaml:${line}: unsupported scalar ${text}`);
  return text;
}

/** `{integrity: sha512-..., tarball: https://...}`: one level, whose values have no comma. */
function flowMap(text, line) {
  if (!text.endsWith('}')) throw new Error(`pnpm-lock.yaml:${line}: unsupported flow mapping`);
  const inner = text.slice(1, -1).trim();
  return Object.fromEntries(
    (inner ? inner.split(/, */) : []).map((pair) => {
      const match = /^([\w-]+): (.+)$/.exec(pair);
      if (!match) throw new Error(`pnpm-lock.yaml:${line}: unsupported flow mapping`);
      return [match[1], scalar(match[2], line)];
    }),
  );
}

/** Per-package fields the SBOM does not use; their values may have syntax the parser does not read. */
const IGNORED = new Set(['engines', 'cpu', 'os', 'libc', 'deprecated', 'transitivePeerDependencies']);

/** Reads the part of YAML that pnpm writes: nested mappings indented by two spaces, with plain or quoted scalars. */
export function parseLockfile(text) {
  const root = {};
  const stack = [root];
  let skipDeeperThan = Infinity;
  for (const [index, line] of text.split(/\r?\n/).entries()) {
    if (line.trim() === '') continue;
    const number = index + 1;
    const spaces = line.length - line.trimStart().length;
    if (spaces > skipDeeperThan || (spaces === skipDeeperThan && line[spaces] === '-')) continue;
    skipDeeperThan = Infinity;
    const match = /^('(?:[^']|'')+'|[^\s'"?&*!|>%@`[{#-](?:[^:]|:(?! |$))*):(?: (.+))?$/.exec(line.trimStart());
    const depth = spaces / 2;
    if (!match || !Number.isInteger(depth) || depth >= stack.length) {
      throw new Error(`pnpm-lock.yaml:${number}: unsupported syntax`);
    }
    const key = scalar(match[1], number);
    const value = match[2];
    stack.length = depth + 1;
    if (depth === 2 && IGNORED.has(key)) {
      skipDeeperThan = spaces;
      continue;
    }
    const parent = stack[depth];
    if (value === undefined) {
      parent[key] = {};
      stack.push(parent[key]);
    } else {
      parent[key] = value.startsWith('{') ? flowMap(value, number) : scalar(value, number);
    }
  }
  if (root.lockfileVersion !== '9.0') throw new Error(`pnpm-lock.yaml: unsupported lockfileVersion ${root.lockfileVersion}`);
  for (const section of ['importers', 'packages', 'snapshots']) {
    if (!root[section]) throw new Error(`pnpm-lock.yaml: no ${section} section`);
  }
  return root;
}

/** `name@version(peer@1.0.0)` without the peers. */
const withoutPeers = (key) => key.replace(/\(.*$/, '');

/** Key in `packages:` of a dependency (`name: version`); the version of an npm alias is a whole key. */
function resolveKey(lock, name, version, from) {
  const key = [`${name}@${version}`, version].find((candidate) => lock.snapshots[candidate]);
  if (!key) throw new Error(`pnpm-lock.yaml: ${from} depends on ${name}@${version}, which has no snapshot`);
  return withoutPeers(key);
}

/** A license expression whose ids are all known, or undefined. */
export function licenseExpression(license) {
  if (typeof license !== 'string') return undefined;
  const ids = license.replace(/[()]/g, ' ').trim().split(/\s+(?:AND|OR)\s+/);
  return ids.every((id) => LICENSES.has(id)) ? license : undefined;
}

/** `name@version` -> declared license, from the manifests in the virtual store of pnpm. */
function installedLicenses(root) {
  const found = new Map();
  const store = join(root, 'node_modules', '.pnpm');
  if (!existsSync(store)) return found;
  const folders = (dir) => (existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory()) : []);
  for (const entry of folders(store)) {
    const modules = join(store, entry.name, 'node_modules');
    // The package itself is a real folder; its dependencies are links, which isDirectory() leaves out.
    for (const { name } of folders(modules)) {
      const names = name.startsWith('@') ? folders(join(modules, name)).map((child) => `${name}/${child.name}`) : [name];
      for (const file of names.map((own) => join(modules, own, 'package.json')).filter((path) => existsSync(path))) {
        const manifest = JSON.parse(readFileSync(file, 'utf8'));
        if (manifest.license !== undefined) found.set(`${manifest.name}@${manifest.version}`, manifest.license);
      }
    }
  }
  return found;
}

/** Purl of an npm package: only the `@` that opens a scope is encoded; an unscoped name has none. */
const npmPurl = (name, version) => `pkg:npm/${name.startsWith('@') ? `%40${name.slice(1)}` : name}@${encodeURIComponent(version)}`;
const npmTarball = (name, version) => `${REGISTRY}/${name}/-/${name.split('/').at(-1)}-${version}.tgz`;

/** Purl of a tarball: GitHub archives have their own purl type, with a lowercase owner and repository. */
function tarballPurl(name, version, url) {
  const github = /^https:\/\/codeload\.github\.com\/([^/]+)\/([^/]+)\/tar\.gz\/([^/]+)$/.exec(url);
  if (github) return `pkg:github/${github[1].toLowerCase()}/${github[2].toLowerCase()}@${github[3]}`;
  return `${npmPurl(name, version)}?download_url=${encodeURIComponent(url)}`;
}

function checksums(integrity = '') {
  return integrity.split(/\s+/).flatMap((entry) => {
    const match = /^(sha1|sha256|sha384|sha512)-([A-Za-z0-9+/]+=*)$/.exec(entry);
    if (!match) return [];
    return [{ algorithm: match[1].toUpperCase(), checksumValue: Buffer.from(match[2], 'base64').toString('hex') }];
  });
}

const purlRef = (purl) => [
  { referenceCategory: 'PACKAGE-MANAGER', referenceType: 'purl', referenceLocator: purl },
];

function copyright(folder) {
  const file = join(folder, 'LICENSE');
  return (existsSync(file) && /^Copyright .+$/m.exec(readFileSync(file, 'utf8'))?.[0].trim()) || NOASSERTION;
}

function headCommit(root) {
  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return undefined;
  }
}

/** Builds the document. Everything but `creationInfo.created` depends only on the commit, the install and `version`. */
export function buildSbom({ root = ROOT, version, commit = headCommit(root), created = new Date(), warn = console.error } = {}) {
  const lock = parseLockfile(readFileSync(join(root, 'pnpm-lock.yaml'), 'utf8'));
  const readManifest = (dir) => JSON.parse(readFileSync(join(root, dir, 'package.json'), 'utf8'));
  const licenses = installedLicenses(root);
  const workspace = readManifest('.');

  const published = readPackages(root)
    .filter((pkg) => pkg.version !== UNRELEASED)
    .map((pkg) => ({ dir: `packages/${pkg.dir}`, manifest: readManifest(`packages/${pkg.dir}`) }));
  const documentVersion = version ?? published.find(({ manifest }) => manifest.name === '@tupik/core')?.manifest.version;
  if (!SEMVER.test(documentVersion ?? '')) throw new Error(`generate-sbom: invalid version ${documentVersion}`);

  const packages = new Map();
  const usedIds = new Set();
  /** Adds a package under `name@version` and returns its SPDXID (letters, digits, `.` and `-` only). */
  const add = (key, idText, fields) => {
    const base = `SPDXRef-Package-${idText.replace(/^@/, '').replace(/[^A-Za-z0-9.-]+/g, '-')}`;
    let id = base;
    for (let n = 2; usedIds.has(id); n += 1) id = `${base}-${n}`;
    usedIds.add(id);
    packages.set(key, { SPDXID: id, ...fields });
    return id;
  };
  const declared = (license, label) => {
    const expression = licenseExpression(license);
    if (license !== undefined && !expression) warn(`generate-sbom: ${label} has an unknown license: ${JSON.stringify(license)}`);
    return expression ?? NOASSERTION;
  };

  const rootId = add('.', workspace.name, {
    name: workspace.name,
    versionInfo: documentVersion,
    supplier: SUPPLIER,
    downloadLocation: `git+${REPOSITORY}.git${commit ? `@${commit}` : ''}`,
    filesAnalyzed: false,
    licenseConcluded: 'MIT',
    licenseDeclared: 'MIT',
    copyrightText: copyright(root),
    primaryPackagePurpose: 'SOURCE',
  });

  const publishedIds = new Map();
  const publishedNames = new Set(published.map(({ manifest }) => manifest.name));
  /** SPDXID of a published package -> the names of its peer dependencies. */
  const publishedPeers = new Map();
  for (const { dir, manifest } of published) {
    const license = declared(manifest.license, manifest.name);
    const key = `${manifest.name}@${manifest.version}`;
    const id = add(key, key, {
      name: manifest.name,
      versionInfo: manifest.version,
      supplier: SUPPLIER,
      downloadLocation: npmTarball(manifest.name, manifest.version),
      filesAnalyzed: false,
      homepage: manifest.homepage ?? REPOSITORY,
      licenseConcluded: license,
      licenseDeclared: license,
      copyrightText: copyright(join(root, dir)),
      primaryPackagePurpose: manifest.bin && !manifest.exports ? 'APPLICATION' : 'LIBRARY',
      externalRefs: purlRef(npmPurl(manifest.name, manifest.version)),
    });
    publishedIds.set(dir, id);
    publishedPeers.set(id, new Set(Object.keys(manifest.peerDependencies ?? {})));
  }

  const workspaceIds = new Set(publishedIds.values());
  for (const key of Object.keys(lock.packages).sort(byCodePoint)) {
    // The site and the examples may install a published version of the same package: it is already in the document.
    if (packages.has(key)) continue;
    const entry = lock.packages[key];
    const at = key.indexOf('@', 1);
    const name = key.slice(0, at);
    const resolved = entry.version ?? key.slice(at + 1);
    const { integrity, tarball } = entry.resolution ?? {};
    if (!SEMVER.test(resolved)) throw new Error(`pnpm-lock.yaml: ${key} has no version`);
    const sums = checksums(integrity);
    const id = add(key, `${name}@${resolved}`, {
      name,
      versionInfo: resolved,
      supplier: name.startsWith('@tupik/') ? SUPPLIER : NOASSERTION,
      downloadLocation: tarball ?? npmTarball(name, resolved),
      filesAnalyzed: false,
      ...(sums.length > 0 ? { checksums: sums } : {}),
      // Nobody reviews the license of each dependency, so only the declared one is known.
      licenseConcluded: NOASSERTION,
      licenseDeclared: declared(licenses.get(`${name}@${resolved}`), key),
      copyrightText: NOASSERTION,
      externalRefs: purlRef(tarball ? tarballPurl(name, resolved, tarball) : npmPurl(name, resolved)),
    });
    // Another version of a published package, such as the one the site installs before it moves to the current one. Its
    // manifest is not in the workspace, and the lockfile records its peers. The peers of a third party stay DEPENDS_ON:
    // the lockfile resolves them, and no importer says that the application installs them.
    if (publishedNames.has(name)) publishedPeers.set(id, new Set(Object.keys(entry.peerDependencies ?? {})));
  }

  const relationships = new Map();
  const relate = (from, relationshipType, to) => {
    const value = { spdxElementId: from, relationshipType, relatedSpdxElement: to };
    relationships.set(Object.values(value).join(' '), value);
  };
  /** `DEPENDS_ON` points at the dependency; the `*_DEPENDENCY_OF` types point from it to its dependent. */
  const depend = (from, type, to) => (type === 'DEPENDS_ON' ? relate(from, type, to) : relate(to, type, from));

  relate('SPDXRef-DOCUMENT', 'DESCRIBES', rootId);
  for (const id of publishedIds.values()) {
    relate('SPDXRef-DOCUMENT', 'DESCRIBES', id);
    relate(rootId, 'CONTAINS', id);
  }

  const GROUPS = {
    dependencies: 'DEPENDS_ON',
    optionalDependencies: 'OPTIONAL_DEPENDENCY_OF',
    devDependencies: 'DEV_DEPENDENCY_OF',
  };
  for (const { dir, manifest } of published) {
    if (!lock.importers[dir]) throw new Error(`pnpm-lock.yaml: no importer ${dir}, run pnpm install`);
    for (const name of Object.keys(manifest.dependencies ?? {})) {
      if (!lock.importers[dir].dependencies?.[name]) throw new Error(`pnpm-lock.yaml: ${dir} has no ${name}, run pnpm install`);
    }
  }
  for (const [dir, importer] of Object.entries(lock.importers)) {
    const own = publishedIds.get(dir);
    const peers = publishedPeers.get(own);
    for (const [group, groupType] of Object.entries(GROUPS)) {
      for (const [name, { version: resolved }] of Object.entries(importer[group] ?? {})) {
        // Nothing that ships depends on the root, the site, the examples or the benchmarks: all of it is tooling.
        // A peer dependency is installed by the application, whatever group the lockfile has it in.
        const type = !own ? 'DEV_DEPENDENCY_OF' : peers.has(name) ? 'PROVIDED_DEPENDENCY_OF' : groupType;
        if (resolved.startsWith('link:')) {
          const target = publishedIds.get(posix.join(dir, resolved.slice('link:'.length)));
          if (own && target) depend(own, type, target);
          else if (own && type === 'DEPENDS_ON') throw new Error(`generate-sbom: ${dir} depends on ${name}, which is not published`);
          continue;
        }
        depend(own ?? rootId, type, packages.get(resolveKey(lock, name, resolved, dir)).SPDXID);
      }
    }
  }
  for (const [key, snapshot] of Object.entries(lock.snapshots)) {
    const from = packages.get(withoutPeers(key));
    if (!from) throw new Error(`pnpm-lock.yaml: the snapshot ${key} has no package`);
    // The importer of a workspace package is the source of truth for its identity and dependencies. When the site installs
    // the published copy at the same version, its snapshot can resolve a dependency to another version (an older release
    // of a workspace package): skip it instead of adding an edge to a package the workspace does not depend on.
    if (workspaceIds.has(from.SPDXID)) continue;
    // The site may install a published version of a package, and its snapshot lists the resolved peers as if they were its
    // own dependencies. They are PROVIDED_DEPENDENCY_OF, as in the importer of the package. That includes a peer the
    // package also has in `dependencies`: both places give the same single relationship.
    const peers = publishedPeers.get(from.SPDXID);
    for (const group of ['dependencies', 'optionalDependencies']) {
      for (const [name, resolved] of Object.entries(snapshot[group] ?? {})) {
        const type = peers?.has(name) ? 'PROVIDED_DEPENDENCY_OF' : GROUPS[group];
        depend(from.SPDXID, type, packages.get(resolveKey(lock, name, resolved, key)).SPDXID);
      }
    }
  }

  const content = {
    packages: [...packages.values()],
    relationships: [...relationships.entries()].sort(([a], [b]) => byCodePoint(a, b)).map(([, value]) => value),
  };
  const revision = commit ?? createHash('sha256').update(JSON.stringify(content)).digest('hex').slice(0, 40);
  return {
    spdxVersion: 'SPDX-2.3',
    dataLicense: 'CC0-1.0',
    SPDXID: 'SPDXRef-DOCUMENT',
    name: `tupik-${documentVersion}`,
    documentNamespace: `https://tupik.org/spdx/tupik-${encodeURIComponent(documentVersion)}-${revision}`,
    creationInfo: {
      created: created.toISOString().replace(/\.\d+Z$/, 'Z'),
      creators: [SUPPLIER, 'Tool: tupik-generate-sbom'],
    },
    ...content,
  };
}

function main() {
  const { values } = parseArgs({
    options: { out: { type: 'string', default: 'sbom.spdx.json' }, version: { type: 'string' } },
  });
  // SOURCE_DATE_EPOCH (seconds) makes the whole file reproducible.
  const epoch = process.env.SOURCE_DATE_EPOCH;
  const sbom = buildSbom({ version: values.version, ...(epoch ? { created: new Date(Number(epoch) * 1000) } : {}) });
  const out = resolve(values.out);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, `${JSON.stringify(sbom, null, 2)}\n`);
  console.log(`generate-sbom: ${values.out} (${sbom.name}, ${sbom.packages.length} packages, ${sbom.relationships.length} relationships)`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  try {
    main();
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
