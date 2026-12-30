import { compileResponseShaper, schemaDataClasses } from '@tupik/core';
import type { SchemaConverter, StandardSchemaV1 } from '@tupik/core';
import { h } from 'preact';
import type { ComponentType } from 'preact';
import { issueText, slugResolver, typeName } from './collection-files.js';
import { parseDocument } from './frontmatter.js';
import { plainPath, registerLlmsEntries } from './llms.js';
import type { LlmsEntry } from './llms.js';
import { renderMarkdownWithToc } from './markdown.js';
import type { MarkdownDocument, MarkdownHeading, MarkdownOptions } from './markdown.js';
import { memoGet, memoSet, renderMemoEnabled } from './render-memo.js';
import type { MemoKey } from './render-memo.js';
import { trimSlashes } from './slashes.js';

export { checkReferences, defineData } from './data.js';
export type { DataCollection, DataEntry, DataOptions, ReferenceCheck, ReferenceTarget } from './data.js';
export { parseDocument } from './frontmatter.js';
export { llmsFiles } from './llms.js';
export type { LlmsEntry } from './llms.js';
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
  /**
   * Only on an entry that came from a component module (`{ default: Component, frontmatter }`, what an MDX compiler
   * emits): the component, rendered with the entry's `data` and `slug` plus the props you pass (such as MDX
   * `components`). Such an entry has no Markdown: `body` and `html` are empty and `toc` is `[]`.
   */
  readonly Content?: ComponentType<Record<string, unknown>>;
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

/** The argument of a `markdown` function: the entry's slug, its validated `data` and its key in `files`. */
export interface MarkdownEntryContext<TData> {
  readonly slug: string;
  /** Validated, with defaults applied, cut to the schema: the same `data` the entry carries (`secret` fields absent). */
  readonly data: TData;
  /** The entry's key in `files`, as given (not resolved). */
  readonly path: string;
}

/** How a collection with `llms` names itself in the llms files. */
export interface CollectionLlmsOptions {
  /**
   * Path segments the links of the entries start with, which also name the folder of the collection under `llms/`:
   * `'blog'` gives the link `/blog/<slug>` and the file `llms/blog/<slug>.md`. Slashes at either end are dropped.
   * Default: the last segment of the collection's `base` when it has one, otherwise nothing.
   */
  readonly base?: string;
}

export interface CollectionOptions<TSchema extends StandardSchemaV1> {
  /** Frontmatter schema. Only the fields it declares reach `data`; `secret` fields never do. */
  readonly schema: TSchema;
  /**
   * `import.meta.glob('./content/blog/*.md', { query: '?raw', import: 'default', eager: true })`. The values are
   * typed `unknown` because that is what the glob returns without a cast; each one must be the text of the file,
   * and a value that is not a string throws at startup with the file and the type received. One exception: a
   * component module, `{ default: Component, frontmatter? }`, as `import.meta.glob('./docs/*.mdx', { eager: true })`
   * returns with an MDX plugin in the build. Its `frontmatter` export goes through the schema and its component is
   * the entry's `Content`; `render` and `markdown` do not apply to it.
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
   * Or a function of the entry (`{ slug, data, path }`), resolved once per entry, so the options can come from
   * the frontmatter itself.
   */
  readonly markdown?: MarkdownOptions | ((entry: MarkdownEntryContext<OutputOf<TSchema>>) => MarkdownOptions);
  /** Standard Schema to JSON Schema, when the schema does not expose one (same option as `createApp`). */
  readonly schemaConverter?: SchemaConverter;
  /**
   * Only read by the dev server's render memo (`tupikPages({ renderMemo })`), which keeps the HTML of a file whose
   * content did not change. A collection with a custom `render`, or with a callback in `markdown`
   * (`transformInline`, `linkAttributes`, `image`, `transformCodeSpan`, or a `markdown` function), is not memoized unless it sets this: a string that stands for
   * everything the callbacks read besides the file itself (a glossary version, for instance). Change it and every
   * file renders again. Without callbacks the memo needs no key. No effect in a build or in production.
   */
  readonly cacheKey?: string;
  /**
   * Record each entry (slug, `data.title` and `data.description` when they are strings, and the Markdown body) for
   * the llms files: `llms.txt`, `llms-full.txt` and `llms/<base>/<slug>.md`. Only has an effect in a build with
   * `tupikPages({ llms: true })`, which writes the files after the prerender; alone it writes nothing. Drafts the
   * collection leaves out are not recorded, and title and description come from the data after the schema cut, so
   * a field the schema does not declare, or a `secret` one, never reaches a file. The link of an entry is a best
   * guess, `/<base>/<slug>`: set `llms: { base: 'blog' }` when the collection is served under another prefix.
   * Default false.
   */
  readonly llms?: boolean | CollectionLlmsOptions;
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

const MARKDOWN_EXTENSIONS = ['md', 'markdown', 'mdx'] as const;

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

/** One file after parsing: a component module also carries its component. */
interface ParsedFile {
  readonly data: Record<string, unknown>;
  readonly body: string;
  readonly slug: string;
  readonly component?: ComponentType<Record<string, unknown>>;
}

/** A component module (`{ default: Component, frontmatter? }`), as an MDX file imported through its compiler. */
function componentModule(value: unknown): { readonly default: ComponentType<Record<string, unknown>>; readonly frontmatter?: unknown } | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  return typeof (value as { default?: unknown }).default === 'function' ? (value as { default: ComponentType<Record<string, unknown>>; frontmatter?: unknown }) : undefined;
}

/** The `frontmatter` export of a component module as the data the schema validates; absent means no fields. */
function exportedFrontmatter(file: string, value: unknown): Record<string, unknown> {
  if (value === undefined) return {};
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error(`content: "${file}": the \`frontmatter\` export must be an object, got ${typeName(value)}`);
  }
  return { ...value };
}

/**
 * The part of a memo slot that is the same for every file of a collection: its `cacheKey` and the Markdown options
 * that are plain data. Undefined when the memo is off, or when the render depends on a function and no `cacheKey`
 * vouches for it.
 */
function memoSettings<TSchema extends StandardSchemaV1>(options: Omit<CollectionOptions<TSchema>, 'render'>, customRender: boolean): string | undefined {
  if (!renderMemoEnabled()) return undefined;
  const markdownOption = options.markdown;
  const markdown = typeof markdownOption === 'function' ? {} : (markdownOption ?? {});
  const callbacks =
    customRender ||
    typeof markdownOption === 'function' ||
    markdown.transformInline !== undefined ||
    markdown.linkAttributes !== undefined ||
    markdown.image !== undefined ||
    markdown.transformCodeSpan !== undefined;
  if (callbacks && options.cacheKey === undefined) return undefined;
  return JSON.stringify([
    options.cacheKey ?? null,
    customRender,
    markdown.headingIds ?? null,
    markdown.html ?? null,
    markdown.slugs ?? null,
    markdown.highlight ?? null,
    markdown.smartypants ?? null,
  ]);
}

/** The Markdown options of one entry: a function of the entry, or the options as they are. */
function markdownFor<TData>(
  markdown: MarkdownOptions | ((entry: MarkdownEntryContext<TData>) => MarkdownOptions) | undefined,
  entry: MarkdownEntryContext<TData>,
): MarkdownOptions {
  return typeof markdown === 'function' ? markdown(entry) : (markdown ?? {});
}

/** The memo key of one file: a custom render also reads the entry data, so that is part of the slot. */
function memoKey(settings: string | undefined, file: string, slug: string, body: string, data: unknown, customRender: boolean): MemoKey | undefined {
  if (settings === undefined) return undefined;
  let extra = '';
  if (customRender) {
    try {
      extra = JSON.stringify(data) ?? '';
    } catch {
      return undefined;
    }
  }
  return { slot: [settings, file, slug, extra].join('\u0000'), source: body };
}

/** The base of the llms records of a collection, checked once: undefined when `llms` is off. */
function llmsBase<TSchema extends StandardSchemaV1>(options: Omit<CollectionOptions<TSchema>, 'render'>): { readonly base?: string } | undefined {
  const llms = options.llms;
  if (llms === undefined || llms === false) return undefined;
  if (llms !== true && llms.base !== undefined) {
    const base = typeof llms.base === 'string' ? trimSlashes(llms.base) : '';
    if (base === '' || !plainPath(base)) throw new Error('content: `llms.base` must be plain path segments such as "blog" or "docs/v2"');
    return { base };
  }
  const folder = options.base?.split(/[/\\]/).filter((segment) => segment !== '' && segment !== '.' && segment !== '..').pop();
  return folder === undefined ? {} : { base: folder };
}

/** What both collection builders share: the checks made once and the steps of one file, in order. */
function collectionPlan<TSchema extends StandardSchemaV1>(options: Omit<CollectionOptions<TSchema>, 'render'>) {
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
  const slugOf = slugResolver('content', MARKDOWN_EXTENSIONS, options.slug, options.base);
  const llms = llmsBase(options);
  const records: LlmsEntry[] = [];
  /** Keeps what the llms files need of an entry; `data` is already cut to the schema. */
  const record = (slug: string, data: unknown, body: string): void => {
    if (llms === undefined) return;
    const { title, description } = (typeof data === 'object' && data !== null ? data : {}) as { title?: unknown; description?: unknown };
    records.push({
      ...llms,
      slug,
      ...(typeof title === 'string' ? { title } : {}),
      ...(typeof description === 'string' ? { description } : {}),
      body,
    });
  };
  return {
    entries,
    record,
    /** Frontmatter, body and slug of one file (and the component of a component module); undefined for a draft the collection leaves out. */
    parse(file: string, source: unknown): ParsedFile | undefined {
      const component = componentModule(source);
      if (typeof source !== 'string' && component === undefined) {
        throw new Error(
          `content: "${file}" must be the text of the file (a string), got ${typeName(source)}; ` +
            "load the files with import.meta.glob(pattern, { query: '?raw', import: 'default', eager: true })",
        );
      }
      const { data, body } = component === undefined ? parseDocument(source as string, file) : { data: exportedFrontmatter(file, component.frontmatter), body: '' };
      const slug = slugOf(file, data);
      if (slugs.has(slug)) throw new Error(`content: "${file}" has the same slug "${slug}" as another file`);
      slugs.add(slug);
      if (data['draft'] === true && options.drafts !== true) return undefined;
      return component === undefined ? { data, body, slug } : { data, body, slug, component: component.default };
    },
    /** Stores the entry of a component module: no Markdown, and `Content` renders the component with the entry data. */
    setComponent(slug: string, data: OutputOf<TSchema>, component: ComponentType<Record<string, unknown>>): void {
      const Content = (props: Record<string, unknown>) => h(component, { data, slug, ...props });
      entries.set(slug, { slug, data, body: '', html: '', toc: [], Content });
      record(slug, data, '');
    },
    /** The validated frontmatter cut to the schema. */
    cut(file: string, data: Record<string, unknown>, result: StandardSchemaV1.Result<unknown>): OutputOf<TSchema> {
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
      return cut as OutputOf<TSchema>;
    },
    collection(): Collection<OutputOf<TSchema>> {
      registerLlmsEntries(records);
      const sorted = [...entries.values()].sort(compareEntries);
      return {
        all: () => [...sorted],
        get: (slug) => entries.get(slug),
      };
    },
  };
}

/**
 * Declares a content collection from Markdown files with frontmatter. Each entry's frontmatter is validated by
 * `schema` and cut to it exactly like page props: undeclared fields are dropped, `secret` fields never leave.
 * Everything is parsed once, here, so a bad file fails at startup with its name.
 */
export function defineCollection<TSchema extends StandardSchemaV1>(options: CollectionOptions<TSchema>): Collection<OutputOf<TSchema>> {
  const render = options.render;
  const plan = collectionPlan(options);
  const settings = memoSettings(options, render !== undefined);
  for (const [file, source] of Object.entries(options.files)) {
    const parsed = plan.parse(file, source);
    if (parsed === undefined) continue;
    const { data, body, slug } = parsed;
    const result = options.schema['~standard'].validate(data);
    if (result instanceof Promise) throw new Error(`${file}: the schema validates asynchronously; use a synchronous schema`);
    const entryData = plan.cut(file, data, result);
    if (parsed.component !== undefined) {
      plan.setComponent(slug, entryData, parsed.component);
      continue;
    }
    const key = memoKey(settings, file, slug, body, entryData, render !== undefined);
    let document = key === undefined ? undefined : memoGet(key);
    if (document === undefined) {
      document =
        render !== undefined
          ? customDocument(render(body, { slug, data: entryData }))
          : renderMarkdownWithToc(body, { ...markdownFor(options.markdown, { slug, data: entryData, path: file }), path: file, slug });
      if (key !== undefined) memoSet(key, document);
    }
    plan.entries.set(slug, { slug, data: entryData, body, html: document.html, toc: document.toc });
    plan.record(slug, entryData, body);
  }
  return plan.collection();
}

/** `CollectionOptions` with a `render` that may be asynchronous. */
export interface CollectionAsyncOptions<TSchema extends StandardSchemaV1> extends Omit<CollectionOptions<TSchema>, 'render'> {
  /**
   * Body to HTML, now or later: return a string, `{ html, toc }`, or a promise of either, so a renderer that loads
   * grammars or themes (Shiki, a unified pipeline) fits. It must sanitize its own output. Entries are rendered one
   * at a time, in the order of `files`.
   */
  readonly render?: (body: string, context: RenderContext<OutputOf<TSchema>>) => CustomRender | Promise<CustomRender>;
}

/** A custom renderer's output as a document, refusing anything that is not HTML with the file that produced it. */
function checkedDocument(file: string, value: unknown): MarkdownDocument {
  const html = typeof value === 'string' ? value : typeof value === 'object' && value !== null ? (value as { html?: unknown }).html : undefined;
  if (typeof html !== 'string') throw new Error(`${file}: \`render\` must return a string or { html, toc }, got ${typeName(value)}`);
  return customDocument(value as CustomRender);
}

/**
 * `defineCollection` for a `render` that returns a promise: the same options, the same entries and the same errors,
 * in a promise that settles when every entry has its HTML. Await it once where the collection is declared
 * (`export const posts = await defineCollectionAsync({ ... })`), so pages and the static build only ever see finished
 * entries. A schema that validates asynchronously is accepted here too. Without `render` the result equals
 * `defineCollection`.
 */
export async function defineCollectionAsync<TSchema extends StandardSchemaV1>(options: CollectionAsyncOptions<TSchema>): Promise<Collection<OutputOf<TSchema>>> {
  const render = options.render;
  const plan = collectionPlan(options);
  const settings = memoSettings(options, render !== undefined);
  for (const [file, source] of Object.entries(options.files)) {
    const parsed = plan.parse(file, source);
    if (parsed === undefined) continue;
    const { data, body, slug } = parsed;
    const entryData = plan.cut(file, data, await options.schema['~standard'].validate(data));
    if (parsed.component !== undefined) {
      plan.setComponent(slug, entryData, parsed.component);
      continue;
    }
    const key = memoKey(settings, file, slug, body, entryData, render !== undefined);
    let document = key === undefined ? undefined : memoGet(key);
    if (document !== undefined) {
      // Memoized by the dev server: the content and the settings of this file did not change.
    } else if (render === undefined) {
      document = renderMarkdownWithToc(body, { ...markdownFor(options.markdown, { slug, data: entryData, path: file }), path: file, slug });
    } else {
      let rendered: unknown;
      try {
        rendered = await render(body, { slug, data: entryData });
      } catch (error) {
        throw new Error(`${file}: render failed (${error instanceof Error ? error.message : String(error)})`, { cause: error });
      }
      document = checkedDocument(file, rendered);
    }
    if (key !== undefined) memoSet(key, document);
    plan.entries.set(slug, { slug, data: entryData, body, html: document.html, toc: document.toc });
    plan.record(slug, entryData, body);
  }
  return plan.collection();
}
