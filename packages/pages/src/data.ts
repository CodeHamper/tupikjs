import type { StandardSchemaV1 } from '@tupik/core';
import { issueText, slugResolver, typeName } from './collection-files.js';
import type { SlugOption } from './collection-files.js';
import { parseYamlData } from './frontmatter.js';

/** One data file: its slug and its content, as the schema returned it (or as loaded, without a schema). */
export interface DataEntry<TData> {
  readonly slug: string;
  readonly data: TData;
}

export interface DataCollection<TData> {
  /** Every entry, sorted by slug. */
  all(): DataEntry<TData>[];
  get(slug: string): DataEntry<TData> | undefined;
}

export interface DataOptions<TSchema extends StandardSchemaV1 | undefined = undefined> {
  /**
   * `import.meta.glob('./data/authors/*.json', { import: 'default', eager: true })`: each value is the parsed
   * content of one file, an object or an array. The raw text of a `.json`, `.yaml` or `.yml` file (a glob with
   * `query: '?raw'`) is parsed here, YAML under the frontmatter rules. Anything else throws at startup with the
   * file and the type received.
   */
  readonly files: Readonly<Record<string, unknown>>;
  /**
   * Validates each file with any Standard Schema library (zod, valibot, arktype...): `data` is what the schema
   * returns, defaults applied. Optional: without it `data` is `unknown`, as loaded. Unlike `defineCollection`
   * the data is not cut to the schema, so the schema library decides what happens to undeclared fields.
   */
  readonly schema?: TSchema;
  /** Where the slug comes from, as in `defineCollection`: `'basename'` (default), `'path'` or a function. */
  readonly slug?: SlugOption;
  /** Prefix removed from each key before the `'path'` slug is taken. Only with `slug: 'path'`. */
  readonly base?: string;
}

type DataOf<T extends StandardSchemaV1 | undefined> = T extends StandardSchemaV1<unknown, infer O> ? O : unknown;

const DATA_EXTENSIONS = ['json', 'yaml', 'yml'] as const;
const GLOB_HINT = "load the files with import.meta.glob(pattern, { import: 'default', eager: true })";

/** A module namespace object, as a glob without `import: 'default'` returns it. */
function isModuleNamespace(value: unknown): value is { readonly default?: unknown } {
  return typeof value === 'object' && value !== null && (value as Record<symbol, unknown>)[Symbol.toStringTag] === 'Module';
}

/** The text of a data file as a value, by the extension of its key. */
function parseText(file: string, text: string): unknown {
  if (/\.json$/i.test(file)) {
    try {
      return JSON.parse(text) as unknown;
    } catch (error) {
      throw new Error(`data: "${file}" is not valid JSON (${error instanceof Error ? error.message : String(error)})`, { cause: error });
    }
  }
  if (/\.ya?ml$/i.test(file)) return parseYamlData(text, file);
  throw new Error(`data: "${file}" is text in a format the collection does not parse; use .json, .yaml or .yml, or import it parsed`);
}

/** The content of one file: an object or an array, from a parsed module, a module namespace or the raw text. */
function loaded(file: string, value: unknown): object {
  const source = isModuleNamespace(value) ? value.default : value;
  const content = typeof source === 'string' ? parseText(file, source) : source;
  if (typeof content !== 'object' || content === null) {
    const hint = typeof content === 'function' || content === undefined ? `; ${GLOB_HINT}` : '';
    throw new Error(`data: "${file}" must be an object or an array (or the JSON/YAML text of one), got ${typeName(content)}${hint}`);
  }
  return content;
}

/**
 * Declares a data collection from JSON or YAML files: authors, tags, navigation, anything that is not a document.
 * It mirrors `defineCollection` without the Markdown: each file is one entry, `{ slug, data }`. Everything is read
 * once, here, so a bad file fails at startup with its name.
 */
export function defineData<TSchema extends StandardSchemaV1 | undefined = undefined>(options: DataOptions<TSchema>): DataCollection<DataOf<TSchema>> {
  const slugOf = slugResolver('data', DATA_EXTENSIONS, options.slug, options.base);
  const schema: StandardSchemaV1 | undefined = options.schema;
  const entries = new Map<string, DataEntry<DataOf<TSchema>>>();
  for (const [file, value] of Object.entries(options.files)) {
    const content = loaded(file, value);
    const slug = slugOf(file, content);
    if (entries.has(slug)) throw new Error(`data: "${file}" has the same slug "${slug}" as another file`);
    let data: unknown = content;
    if (schema !== undefined) {
      const result = schema['~standard'].validate(content);
      if (result instanceof Promise) {
        // The rejected run must not surface later as an unhandled rejection.
        result.catch(() => undefined);
        throw new Error(`${file}: the schema validates asynchronously; use a synchronous schema`);
      }
      if (result.issues !== undefined) throw new Error(`${file}: data does not match the schema (${issueText(result.issues)})`);
      data = result.value;
    }
    entries.set(slug, { slug, data: data as DataOf<TSchema> });
  }
  const sorted = [...entries.values()].sort((a, b) => (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0));
  return {
    all: () => [...sorted],
    get: (slug) => entries.get(slug),
  };
}

/** What `checkReferences` reads from a collection: `defineCollection` and `defineData` both fit. */
interface ReferenceSource {
  all(): readonly { readonly slug: string; readonly data: unknown }[];
  get(slug: string): unknown;
}

/** The collection a field points at, and the name the error calls it by. */
export interface ReferenceTarget {
  readonly name: string;
  readonly to: ReferenceSource;
}

export interface ReferenceCheck {
  /** Name of the collection being checked, for the error. */
  readonly name: string;
  readonly collection: ReferenceSource;
  /**
   * Field of `data` to the collection its value must name. The field is a key or a dotted path (`meta.editor`); its
   * value is a slug or a list of slugs. An absent field (`undefined` or `null`) is not checked: say in the schema
   * whether it is required.
   */
  readonly references: Readonly<Record<string, ReferenceTarget>>;
}

/** The value at a dotted path of own properties; undefined as soon as a step is missing. */
function valueAt(data: unknown, path: readonly string[]): unknown {
  let value = data;
  for (const key of path) {
    if (typeof value !== 'object' || value === null || !Object.hasOwn(value, key)) return undefined;
    value = (value as Record<string, unknown>)[key];
  }
  return value;
}

/** How many broken references one error lists before it only counts the rest. */
const MAX_LISTED = 20;

/**
 * Checks that every reference field of a collection names an entry of another one (an `author` that is a slug of
 * `authors`), and throws one error that lists each broken reference by collection, entry and field. Call it once
 * at startup, next to the collections, so a typo fails the build and not the page.
 */
export function checkReferences(check: ReferenceCheck): void {
  const targets = Object.entries(check.references).map(([field, target]) => {
    if (typeof target !== 'object' || target === null || typeof target.name !== 'string' || typeof target.to?.get !== 'function') {
      throw new Error(`content: checkReferences: the reference "${field}" of ${check.name} needs \`name\` and \`to\` (a collection)`);
    }
    return { field, path: field.split('.'), target };
  });
  const problems: string[] = [];
  for (const entry of check.collection.all()) {
    for (const { field, path, target } of targets) {
      const value = valueAt(entry.data, path);
      if (value === undefined || value === null) continue;
      const items: readonly (readonly [string, unknown])[] = Array.isArray(value)
        ? value.map((item: unknown, index) => [`${field}[${index}]`, item] as const)
        : [[field, value]];
      for (const [label, slug] of items) {
        const where = `${check.name} "${entry.slug}": field "${label}"`;
        if (typeof slug !== 'string') problems.push(`${where} must be a slug (a string) or a list of slugs, got ${typeName(slug)}`);
        else if (target.to.get(slug) === undefined) problems.push(`${where} references "${slug}", which is not an entry of ${target.name}`);
      }
    }
  }
  if (problems.length === 0) return;
  if (problems.length === 1) throw new Error(`content: ${problems[0] as string}`);
  const listed = problems.slice(0, MAX_LISTED).map((problem) => `\n  - ${problem}`);
  const rest = problems.length > MAX_LISTED ? `\n  - and ${problems.length - MAX_LISTED} more` : '';
  throw new Error(`content: ${problems.length} broken references${listed.join('')}${rest}`);
}
