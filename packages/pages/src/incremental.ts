import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import type { AuditRender } from './audit.js';

/** The format of the cache folder: a cache written by another format is not read. */
const FORMAT = 1;
const INDEX_FILE = 'index.json';
const PAGES_DIR = 'pages';

/** Lock files, in the order they are looked for: the first one found from the root upwards counts. */
const LOCK_FILES = ['pnpm-lock.yaml', 'package-lock.json', 'npm-shrinkwrap.json', 'yarn.lock', 'bun.lock', 'bun.lockb'] as const;

const sha256 = (value: string | Uint8Array): string => createHash('sha256').update(value).digest('hex');

/** A page of the last build, as it answered: the response body before the build changed it, and what its render recorded. */
export interface CachedPage {
  readonly body: Uint8Array;
  readonly contentType: string;
  readonly renders: readonly AuditRender[];
}

interface IndexEntry {
  /** Hash of the key the page declared. */
  readonly key: string;
  /** Hash of the stored body: a body that no longer matches is not used. */
  readonly body: string;
  readonly contentType: string;
  readonly renders: readonly AuditRender[];
}

interface CacheIndex {
  readonly version: number;
  readonly fingerprint: string;
  /** Hash of the llms files of the build, when it wrote them. */
  readonly llms?: string;
  readonly pages: Readonly<Record<string, IndexEntry>>;
}

/** The rendered pages of the last build, kept by the key each page declared. */
export interface PrerenderCache {
  /** Why the cache of the last build is not used, when it is not; undefined for a cache that was read, or a first build. */
  readonly ignored: string | undefined;
  /** Hash of the llms files of the last build, when the cache was read and that build wrote them. */
  readonly llms: string | undefined;
  /** The stored page of `path`, when it was stored under the same key and its body is intact. It stays in the cache. */
  reuse(path: string, key: string): Promise<CachedPage | undefined>;
  /** Stores what `path` answered in this build under its key. */
  store(path: string, key: string, page: CachedPage): Promise<void>;
  /** Writes the index of this build (only the pages reused or stored in it) and removes every other stored body. */
  commit(llms: string | undefined): Promise<void>;
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const isHash = (value: unknown): value is string => typeof value === 'string' && /^[0-9a-f]{64}$/.test(value);

function isRender(value: unknown): value is AuditRender {
  if (!isRecord(value) || typeof value['file'] !== 'string' || typeof value['path'] !== 'string') return false;
  if (value['pattern'] !== undefined && typeof value['pattern'] !== 'string') return false;
  const islands = value['islands'];
  return (
    Array.isArray(islands) &&
    islands.every(
      (island: unknown) =>
        isRecord(island) &&
        typeof island['name'] === 'string' &&
        Array.isArray(island['classified']) &&
        island['classified'].every(
          (item: unknown) => isRecord(item) && typeof item['prop'] === 'string' && typeof item['field'] === 'string' && typeof item['class'] === 'string',
        ),
    )
  );
}

function isEntry(value: unknown): value is IndexEntry {
  return (
    isRecord(value) && isHash(value['key']) && isHash(value['body']) && typeof value['contentType'] === 'string' && Array.isArray(value['renders']) && value['renders'].every(isRender)
  );
}

/** The index as written by `commit`, or the reason it cannot be trusted. Every field is checked: the file may be anything. */
function readIndex(text: string, fingerprint: string): CacheIndex | string {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return 'its index is not valid JSON';
  }
  if (!isRecord(parsed) || parsed['version'] !== FORMAT) return 'its index is of another format';
  const { fingerprint: stored, llms, pages } = parsed;
  if (typeof stored !== 'string' || (llms !== undefined && !isHash(llms)) || !isRecord(pages) || !Object.values(pages).every(isEntry)) {
    return 'its index is damaged';
  }
  if (stored !== fingerprint) return 'the server bundle, the client assets or the dependencies changed since it was written';
  return { version: FORMAT, fingerprint, ...(llms === undefined ? {} : { llms }), pages: pages as Record<string, IndexEntry> };
}

/**
 * Opens the cache folder of an incremental build. A cache that is missing, damaged, of another format or written for
 * another `fingerprint` is empty: every page renders, and `commit` replaces what the folder held.
 */
export async function openPrerenderCache(dir: string, fingerprint: string): Promise<PrerenderCache> {
  const bodyFile = (path: string): string => join(dir, PAGES_DIR, sha256(path));
  let previous: CacheIndex | undefined;
  let ignored: string | undefined;
  const text = await readFile(join(dir, INDEX_FILE), 'utf8').catch(() => undefined);
  if (text !== undefined) {
    const read = readIndex(text, fingerprint);
    if (typeof read === 'string') ignored = read;
    else previous = read;
  }
  const next: Record<string, IndexEntry> = {};

  return {
    ignored,
    llms: previous?.llms,
    async reuse(path, key) {
      const entry = previous !== undefined && Object.hasOwn(previous.pages, path) ? previous.pages[path] : undefined;
      if (entry === undefined || entry.key !== sha256(key)) return undefined;
      const body = await readFile(bodyFile(path)).catch(() => undefined);
      // A body that was removed, cut short or edited is not the page that was rendered.
      if (body === undefined || sha256(body) !== entry.body) return undefined;
      next[path] = entry;
      return { body: new Uint8Array(body), contentType: entry.contentType, renders: entry.renders };
    },
    async store(path, key, page) {
      const file = bodyFile(path);
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, page.body);
      next[path] = { key: sha256(key), body: sha256(page.body), contentType: page.contentType, renders: page.renders };
    },
    async commit(llms) {
      await mkdir(join(dir, PAGES_DIR), { recursive: true });
      const sorted = Object.fromEntries(Object.entries(next).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
      const index: CacheIndex = { version: FORMAT, fingerprint, ...(llms === undefined ? {} : { llms }), pages: sorted };
      // Written whole or not at all: a build stopped here leaves the index of the last one.
      const temporary = join(dir, INDEX_FILE + '.tmp');
      await writeFile(temporary, JSON.stringify(index) + '\n');
      await rename(temporary, join(dir, INDEX_FILE));
      const kept = new Set(Object.keys(next).map((path) => sha256(path)));
      for (const name of await readdir(join(dir, PAGES_DIR))) {
        if (!kept.has(name)) await rm(join(dir, PAGES_DIR, name), { recursive: true, force: true });
      }
    },
  };
}

/** Every file under `dir`, as `relative path` and content hash, sorted; empty when the folder does not exist. */
async function folderHashes(dir: string): Promise<string[]> {
  const names = await readdir(dir, { recursive: true, withFileTypes: true }).catch(() => []);
  const lines: string[] = [];
  for (const entry of names) {
    if (!entry.isFile()) continue;
    const file = join(entry.parentPath, entry.name);
    lines.push(`${relative(dir, file).split(sep).join('/')}\n${sha256(await readFile(file))}`);
  }
  return lines.sort();
}

/** The first lock file found in `from` or a folder above it, as its name and content hash. */
async function lockFileHash(from: string): Promise<string> {
  for (let dir = resolve(from); ; dir = dirname(dir)) {
    for (const name of LOCK_FILES) {
      const content = await readFile(join(dir, name)).catch(() => undefined);
      if (content !== undefined) return `${name}\n${sha256(content)}`;
    }
    if (dirname(dir) === dir) return 'no lock file';
  }
}

/** The version of this package, read from its `package.json`; a version that cannot be read is `unknown`. */
async function ownVersion(): Promise<string> {
  try {
    const manifest: unknown = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
    return isRecord(manifest) && typeof manifest['version'] === 'string' ? manifest['version'] : 'unknown';
  } catch {
    return 'unknown';
  }
}

/** What the fingerprint of a build is made of. */
export interface FingerprintSource {
  /** The Vite root: the lock file is looked for from here upwards. */
  readonly root: string;
  /** The server bundle folder (`<outDir>/server`). */
  readonly server: string;
  /** The client folder (`<outDir>/client`), for its Vite manifest. */
  readonly client: string;
  /** The public base path of the site. */
  readonly base: string;
}

/**
 * One hash for everything a rendered page depends on besides its own data: every file of the server bundle (the
 * code of the pages, layouts and components, the options of `createPages`, the Markdown settings and any content
 * the bundle imports), the client manifest (the URLs of the scripts and styles a page links), the lock file (the
 * dependencies the bundle leaves external), the version of this package, the Node.js version and the base path.
 * A stored page is only used by a build with the same fingerprint.
 */
export async function buildFingerprint(source: FingerprintSource): Promise<string> {
  const manifest = await readFile(join(source.client, '.vite', 'manifest.json')).catch(() => undefined);
  return sha256(
    JSON.stringify([
      FORMAT,
      await ownVersion(),
      process.version,
      source.base,
      await folderHashes(source.server),
      manifest === undefined ? 'no client manifest' : sha256(manifest),
      await lockFileHash(source.root),
    ]),
  );
}

/** One hash for a list of files, by output path and content, whatever their order. */
export function filesHash(files: readonly { readonly file: string; readonly body: string | Uint8Array }[]): string {
  return sha256(
    files
      .map(({ file, body }) => `${file}\n${sha256(body)}`)
      .sort()
      .join('\n'),
  );
}

/** Whether `dir` is `parent` or a folder inside it. */
export function isInside(dir: string, parent: string): boolean {
  const path = relative(resolve(parent), resolve(dir));
  // A relative path that climbs, or (on Windows) one that names another drive, leaves the parent.
  return path === '' || (path !== '..' && !path.startsWith('..' + sep) && !isAbsolute(path));
}
