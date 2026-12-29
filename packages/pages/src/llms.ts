import type { StaticFile } from './prerender.js';

/** What a collection with `llms` keeps of one entry, for the files a build with `tupikPages({ llms: true })` writes. */
export interface LlmsEntry {
  readonly slug: string;
  /** `data.title`, when it is a string. */
  readonly title?: string;
  /** `data.description`, when it is a string. */
  readonly description?: string;
  /** The Markdown body as written, without the frontmatter block. */
  readonly body: string;
  /** Path segments the links of the collection start with, which also name its folder under `llms/` (`docs`). */
  readonly base?: string;
}

const REGISTRY = Symbol.for('tupik.pages.llms');

/** The entries recorded in this process, shared through `globalThis` so the Vite plugin finds them in the server bundle. */
export function llmsEntries(): LlmsEntry[] {
  const holder = globalThis as unknown as Record<symbol, LlmsEntry[] | undefined>;
  return (holder[REGISTRY] ??= []);
}

/** Empties the list before a server bundle is imported for a build. */
export function clearLlms(): void {
  llmsEntries().length = 0;
}

const keyOf = (entry: LlmsEntry): string => `${entry.base ?? ''}\u0000${entry.slug}`;

/**
 * Called by a collection with its entries. An entry recorded before under the same base and slug is replaced, so a
 * dev server that evaluates the app again on every change keeps one record per entry.
 */
export function registerLlmsEntries(entries: readonly LlmsEntry[]): void {
  if (entries.length === 0) return;
  const list = llmsEntries();
  const replaced = new Set(entries.map(keyOf));
  let kept = 0;
  for (const entry of list) {
    if (!replaced.has(keyOf(entry))) list[kept++] = entry;
  }
  list.length = kept;
  list.push(...entries);
}

/** Whether a path is plain segments: relative, `/` separators, no empty, `.` or `..` segment, no backslash or drive. */
export function plainPath(path: string): boolean {
  return !/[\\\u0000]|^[A-Za-z]:/.test(path) && path.split('/').every((segment) => segment !== '' && segment !== '.' && segment !== '..');
}

const oneLine = (text: string): string => text.replace(/\s+/g, ' ').trim();

/** Whether a UTF-16 code unit is JavaScript whitespace (`\s`). */
function isWhitespace(code: number): boolean {
  return (
    code === 0x20 ||
    (code >= 0x09 && code <= 0x0d) ||
    code === 0xa0 ||
    code === 0x1680 ||
    (code >= 0x2000 && code <= 0x200a) ||
    code === 0x2028 ||
    code === 0x2029 ||
    code === 0x202f ||
    code === 0x205f ||
    code === 0x3000 ||
    code === 0xfeff
  );
}

/** The body without the blank lines around it: the files put their own. */
function trimmed(body: string): string {
  let start = 0;
  while (start < body.length) {
    let end = start;
    while (end < body.length && (body[end] === ' ' || body[end] === '\t')) end += 1;
    if (body[end] === '\r' && body[end + 1] === '\n') end += 2;
    else if (body[end] === '\n') end += 1;
    else break;
    start = end;
  }
  let end = body.length;
  while (end > start && isWhitespace(body.charCodeAt(end - 1))) end -= 1;
  return body.slice(start, end);
}

const TEXT = 'text/plain; charset=utf-8';
const MARKDOWN = 'text/markdown; charset=utf-8';

/**
 * The llms files of the recorded entries; none for an empty list.
 *
 * - `llms.txt`: one line per entry, sorted by link: `- <title or slug> <link>`, then ` — <description>` when there is one.
 * - `llms-full.txt`: per entry, in the same order, the title (or slug), the link, the description when there is one,
 *   a blank line and the body; a `---` line between entries.
 * - `llms/<base>/<slug>.md` per entry (`llms/<slug>.md` for a collection without a base, so the first segment of the
 *   slug is the folder): `# <title or slug>`, `> <link>`, the description when there is one, and the body.
 *
 * The link is a best guess of where the entry is served: `/`, the base of the collection when it has one, and the
 * slug, each segment percent-encoded. Nothing checks that a page answers there. Title and description are written
 * on one line; the body loses only the blank lines around it.
 *
 * Throws for a slug or base that is not a plain relative path (absolute, with a `.`, `..` or empty segment, or a
 * backslash), naming it, so no file is written outside `llms/`; and for two entries with the same link.
 */
export function llmsFiles(entries: readonly LlmsEntry[]): StaticFile[] {
  if (entries.length === 0) return [];
  const seen = new Set<string>();
  const items = entries.map((entry) => {
    const { slug, base } = entry;
    if (base !== undefined && !plainPath(base)) throw new Error(`tupik-pages: llms: the base ${JSON.stringify(base)} cannot name a folder; use plain segments such as "docs"`);
    if (!plainPath(slug)) throw new Error(`tupik-pages: llms: the slug ${JSON.stringify(slug)} cannot name a file; use plain segments such as "guide/intro"`);
    const name = base === undefined ? slug : `${base}/${slug}`;
    const link = '/' + name.split('/').map(encodeURIComponent).join('/');
    if (seen.has(link)) throw new Error(`tupik-pages: llms: two entries have the link ${link}; give one collection another \`llms.base\``);
    seen.add(link);
    const title = oneLine(entry.title ?? '') || slug;
    const description = oneLine(entry.description ?? '');
    return { name, link, title, description, body: trimmed(entry.body) };
  });
  items.sort((a, b) => (a.link < b.link ? -1 : a.link > b.link ? 1 : 0));

  const index = items.map(({ title, link, description }) => `- ${title} ${link}${description === '' ? '' : ` — ${description}`}\n`).join('');
  const full = items
    .map(({ title, link, description, body }) => `${title}\n${link}\n${description === '' ? '' : `${description}\n`}\n${body}\n`)
    .join('---\n');
  return [
    { path: '/llms.txt', file: 'llms.txt', body: index, contentType: TEXT },
    { path: '/llms-full.txt', file: 'llms-full.txt', body: full, contentType: TEXT },
    ...items.map(({ name, title, link, description, body }) => ({
      path: `/llms/${name}.md`,
      file: `llms/${name}.md`,
      body: `# ${title}\n\n> ${link}\n\n${description === '' ? '' : `${description}\n\n`}${body}\n`,
      contentType: MARKDOWN,
    })),
  ];
}
