import { compileResponseShaper, schemaDataClasses } from '@tupik/core';
import type { SchemaConverter, StandardSchemaV1 } from '@tupik/core';
import { parseDocument } from './frontmatter.js';
import { renderMarkdownWithToc } from './markdown.js';
import type { MarkdownDocument, MarkdownHeading, MarkdownOptions } from './markdown.js';

export { parseDocument } from './frontmatter.js';
export type { FrontmatterMap, FrontmatterValue, ParsedDocument } from './frontmatter.js';
export { mapText, renderMarkdown, renderMarkdownWithToc } from './markdown.js';
export type {
  ImageAttributes,
  InlineTransformContext,
  LinkAttributes,
  MarkdownDocument,
  MarkdownHeading,
  MarkdownImage,
  MarkdownLink,
  MarkdownOptions,
} from './markdown.js';

/** One content file: its slug (from the file name, or as the `slug` option says), the frontmatter after schema and cut, the Markdown body and its HTML. */
export interface Entry<TData> {
  readonly slug: string;
  readonly data: TData;
  readonly html: string;
  /** The Markdown body as written, without the frontmatter block. Raw text: escape it before putting it in HTML. */
  readonly body: string;
  /** Headings of the rendered body; ids are always computed, and the HTML uses them unless `headingIds: false`. Empty when a custom `render` returns a string, unless it returns its own `toc`. */
  readonly toc: readonly MarkdownHeading[];
}

export interface Collection<TData> {
  /** Every entry (drafts only when the collection allows them), newest first by `date`, else by slug. */
  all(): Entry<TData>[];
  get(slug: string): Entry<TData> | undefined;
}

/** What a custom `render` returns: the HTML, or the HTML with the headings of its table of contents. */
export type CustomRender = string | { readonly html: string; readonly toc?: readonly MarkdownHeading[] };

/** The second argument of a custom `render`: the entry's slug and its data, typed as the collection's output. */
export interface RenderContext<TData> {
  readonly slug: string;
  /** Validated, with defaults applied, cut to the schema: the same `data` the entry carries (`secret` fields absent). */
  readonly data: TData;
}

export interface CollectionOptions<TSchema extends StandardSchemaV1> {
  /** Frontmatter schema. Only the fields it declares reach `data`; `secret` fields never do. */
  readonly schema: TSchema;
  /**
   * `import.meta.glob('./content/blog/*.md', { query: '?raw', import: 'default', eager: true })`. The values are
   * typed `unknown` because that is what the glob returns without a cast; each one must be the text of the file,
   * and a value that is not a string throws at startup with the file and the type received.
   */
  readonly files: Readonly<Record<string, unknown>>;
  /**
   * Where the slug of an entry comes from. `'basename'` (default): the file name without `.md`/`.markdown`, so the
   * same name in two folders is an error. `'path'`: the whole key in `files` without the extension, with `/`
   * separators and no `./`, `../` or leading slash, so `docs/guide/intro.md` and `docs/api/intro.md` both fit; set
   * `base` to drop a common prefix. A function gets the key and the frontmatter as parsed (before the schema, so it
   * is `unknown`) and returns the slug. Two files with the same slug are always an error.
   */
  readonly slug?: 'basename' | 'path' | ((file: string, data: unknown) => string);
  /**
   * Prefix removed from each key before the `'path'` slug is taken, such as `'./content/docs'`: the entry of
   * `./content/docs/guide/intro.md` is then `guide/intro`. A file outside it throws. Only with `slug: 'path'`.
   */
  readonly base?: string;
  /** Dev mode: a `secret` field in an entry throws instead of being cut. */
  readonly dev?: boolean;
  /**
   * A frontmatter field the schema does not declare: `'error'` throws at startup with the file and the field,
   * `'strip'` cuts it silently. Default: `'error'` when `dev` is true, `'strip'` otherwise, so a production build
   * never breaks on a field that was fine before. `draft` is read by the collection and never counts as undeclared.
   */
  readonly unknownFields?: 'strip' | 'error';
  /** Keep entries with `draft: true`. Default: they are left out. */
  readonly drafts?: boolean;
  /**
   * Body to HTML. Default: the built-in Markdown renderer, which escapes all raw HTML; a custom one must sanitize
   * its own output. Return a string, or `{ html, toc }` to supply the table of contents too. The second argument
   * carries the slug and the validated `data`, so a plugin can take options from the frontmatter.
   */
  readonly render?: (body: string, context: RenderContext<OutputOf<TSchema>>) => CustomRender;
  /**
   * Options for the built-in Markdown renderer; a custom `render` ignores them. Heading ids default to on here, and
   * `path` and `slug` are set per entry (the file's key in `files` and its slug), so `transformInline` sees them.
   */
  readonly markdown?: MarkdownOptions;
  /** Standard Schema to JSON Schema, when the schema does not expose one (same option as `createApp`). */
  readonly schemaConverter?: SchemaConverter;
}

/** Top-level frontmatter keys the schema does not declare: the cut dropped them and they are not `secret` (that field keeps its own rule). */
function undeclaredKeys(data: Record<string, unknown>, cut: unknown, schema: StandardSchemaV1): string[] {
  const kept = typeof cut === 'object' && cut !== null ? cut : {};
  const secret = new Set((schemaDataClasses(schema).secret ?? []).filter((path) => !path.includes('.')));
  return Object.keys(data).filter((key) => key !== 'draft' && !secret.has(key) && !Object.hasOwn(kept, key));
}

/** A custom renderer's output as a document: a plain string has no table of contents. */
function customDocument(value: CustomRender): MarkdownDocument {
  return typeof value === 'string' ? { html: value, toc: [] } : { html: value.html, toc: value.toc ?? [] };
}

type OutputOf<T extends StandardSchemaV1> = T extends StandardSchemaV1<unknown, infer O> ? O : never;

const FILE_NAME = /([^/\\]+?)(?:\.(?:md|markdown))?$/i;
const EXTENSION = /\.(?:md|markdown)$/i;

/** A path with `/` separators and without empty, `.` or `..` segments, so it never starts with `/` or climbs out. */
function cleanPath(path: string): string {
  return path
    .split(/[/\\]/)
    .filter((segment) => segment !== '' && segment !== '.' && segment !== '..')
    .join('/');
}

/** What a value of `files` is, for the error that rejects it. */
function typeName(value: unknown): string {
  return value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value;
}

/** The function that names each entry, from the `slug` and `base` options (checked once, before any file). */
function slugResolver(slug: CollectionOptions<StandardSchemaV1>['slug'], base: string | undefined): (file: string, data: unknown) => string {
  if (base !== undefined && slug !== 'path') throw new Error("content: `base` only applies with slug: 'path'");
  if (slug === undefined || slug === 'basename') return (file) => (FILE_NAME.exec(file) as RegExpExecArray)[1] as string;
  if (typeof slug === 'function') {
    return (file, data) => {
      const value: unknown = slug(file, data);
      if (typeof value !== 'string' || value === '') {
        throw new Error(`content: "${file}": the \`slug\` function must return a non-empty string, got ${typeof value === 'string' ? '""' : typeName(value)}`);
      }
      return value;
    };
  }
  if (slug !== 'path') throw new Error("content: `slug` must be 'basename', 'path' or a function");
  const prefix = base === undefined ? '' : cleanPath(base);
  return (file) => {
    const path = cleanPath(file);
    if (prefix === '') return path.replace(EXTENSION, '');
    if (!path.startsWith(`${prefix}/`)) throw new Error(`content: "${file}" is not under base "${base as string}"`);
    return path.slice(prefix.length + 1).replace(EXTENSION, '');
  };
}

function issueText(issues: readonly StandardSchemaV1.Issue[]): string {
  return issues
    .map((issue) => (issue.path ?? []).map((part) => String(typeof part === 'object' ? part.key : part)).join('.') + ': ' + issue.message)
    .join('; ');
}

function compareEntries(a: Entry<unknown>, b: Entry<unknown>): number {
  const dateOf = (entry: Entry<unknown>): string | undefined => {
    const date = (entry.data as { date?: unknown } | null)?.date;
    return typeof date === 'string' || typeof date === 'number' ? String(date) : undefined;
  };
  const left = dateOf(a);
  const right = dateOf(b);
  if (left !== undefined && right !== undefined && left !== right) return left < right ? 1 : -1;
  return a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0;
}

/**
 * Declares a content collection from Markdown files with frontmatter. Each entry's frontmatter is validated by
 * `schema` and cut to it exactly like page props: undeclared fields are dropped, `secret` fields never leave.
 * Everything is parsed once, here, so a bad file fails at startup with its name.
 */
export function defineCollection<TSchema extends StandardSchemaV1>(options: CollectionOptions<TSchema>): Collection<OutputOf<TSchema>> {
  const render = options.render;
  const dev = options.dev ?? false;
  const unknownFields = options.unknownFields ?? (dev ? 'error' : 'strip');
  const shaper = compileResponseShaper(
    { 200: options.schema },
    { mode: 'strip', converter: options.schemaConverter, dev, label: 'content' },
  );
  if (shaper === undefined) {
    throw new Error(
      'content: the schema has no field list, so entries could not be cut; use a schema that exposes JSON Schema, ' +
        'pass schemaConverter or list the fields with classify(schema, classes, { fields })',
    );
  }
  const entries = new Map<string, Entry<OutputOf<TSchema>>>();
  // Over every file, drafts included, so the check does not depend on the order of the files.
  const slugs = new Set<string>();
  const slugOf = slugResolver(options.slug, options.base);
  for (const [file, source] of Object.entries(options.files)) {
    if (typeof source !== 'string') {
      throw new Error(
        `content: "${file}" must be the text of the file (a string), got ${typeName(source)}; ` +
          "load the files with import.meta.glob(pattern, { query: '?raw', import: 'default', eager: true })",
      );
    }
    const { data, body } = parseDocument(source, file);
    const slug = slugOf(file, data);
    if (slugs.has(slug)) throw new Error(`content: "${file}" has the same slug "${slug}" as another file`);
    slugs.add(slug);
    if (data['draft'] === true && options.drafts !== true) continue;
    const result = options.schema['~standard'].validate(data);
    if (result instanceof Promise) throw new Error(`${file}: the schema validates asynchronously; use a synchronous schema`);
    if (result.issues !== undefined) throw new Error(`${file}: frontmatter does not match the schema (${issueText(result.issues)})`);
    let cut: unknown;
    try {
      cut = shaper(result.value, 200);
    } catch (error) {
      throw new Error(`${file}: ${error instanceof Error ? error.message : String(error)}`, { cause: error });
    }
    if (unknownFields === 'error') {
      const [key] = undeclaredKeys(data, cut, options.schema);
      if (key !== undefined) throw new Error(`${file}: frontmatter field "${key}" is not declared in the schema (declare it, or set unknownFields: 'strip' to cut it)`);
    }
    const entryData = cut as OutputOf<TSchema>;
    const document =
      render !== undefined
        ? customDocument(render(body, { slug, data: entryData }))
        : renderMarkdownWithToc(body, { ...options.markdown, path: file, slug });
    entries.set(slug, { slug, data: entryData, body, html: document.html, toc: document.toc });
  }
  const sorted = [...entries.values()].sort(compareEntries);
  return {
    all: () => [...sorted],
    get: (slug) => entries.get(slug),
  };
}
