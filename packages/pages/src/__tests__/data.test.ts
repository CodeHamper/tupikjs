import { describe, expect, expectTypeOf, it } from 'vitest';
import { z } from 'zod';
import { checkReferences, defineCollection, defineData } from '../content.js';
import type { DataEntry } from '../content.js';

describe('defineData', () => {
  it('returns { slug, data } per file, sorted by slug, from parsed modules', () => {
    const authors = defineData({
      files: { './authors/zoe.json': { name: 'Zoe' }, './authors/ana.json': { name: 'Ana', links: ['a'] } },
    });

    expect(authors.all()).toEqual([
      { slug: 'ana', data: { name: 'Ana', links: ['a'] } },
      { slug: 'zoe', data: { name: 'Zoe' } },
    ]);
    expect(authors.get('zoe')).toEqual({ slug: 'zoe', data: { name: 'Zoe' } });
    expect(authors.get('nobody')).toBeUndefined();
    expectTypeOf(authors.all()).toEqualTypeOf<DataEntry<unknown>[]>();
  });

  it('parses raw JSON and YAML text by the file extension', () => {
    const data = defineData({
      files: {
        './d/a.json': '{"n": 1, "list": [1, 2]}',
        './d/b.yaml': 'n: 2\nwhen: 2026-12-09\nok: yes\n',
        './d/c.yml': '- one\n- two\n',
      },
    });

    expect(data.get('a')?.data).toEqual({ n: 1, list: [1, 2] });
    expect(data.get('b')?.data).toEqual({ n: 2, when: '2026-12-09', ok: 'yes' });
    expect(data.get('c')?.data).toEqual(['one', 'two']);
  });

  it('takes the default export of a module namespace', () => {
    const namespace = Object.freeze(Object.create(null, { [Symbol.toStringTag]: { value: 'Module' }, default: { value: { name: 'Ana' }, enumerable: true } })) as unknown;

    expect(defineData({ files: { './a/ana.json': namespace } }).get('ana')?.data).toEqual({ name: 'Ana' });
  });

  it('rejects a value that is not an object, an array or parseable text, naming the file and the type', () => {
    const load = (value: unknown, file = './d/a.json'): unknown => defineData({ files: { [file]: value } });

    expect(() => load(7)).toThrow('data: "./d/a.json" must be an object or an array (or the JSON/YAML text of one), got number');
    expect(() => load(null)).toThrow(/"\.\/d\/a\.json" must be an object or an array .* got null/);
    expect(() => load(() => Promise.resolve({}))).toThrow(/got function; load the files with import\.meta\.glob\(pattern, \{ import: 'default', eager: true \}\)/);
    expect(() => load('{"n": 1', './d/a.json')).toThrow(/^data: "\.\/d\/a\.json" is not valid JSON \(/);
    expect(() => load('"just text"')).toThrow(/must be an object or an array .* got string/);
    expect(() => load('a: 1\na: 2\n', './d/a.yaml')).toThrow(/^\.\/d\/a\.yaml:2: /);
    expect(() => load('x', './d/a.toml')).toThrow('data: "./d/a.toml" is text in a format the collection does not parse; use .json, .yaml or .yml, or import it parsed');
    expect(() => load('k: !!binary aGk=\n', './d/a.yaml')).toThrow(/YAML tags are not allowed/);
  });

  it('refuses the same slug twice and supports path slugs like defineCollection', () => {
    expect(() => defineData({ files: { './a/x.json': {}, './b/x.yaml': {} } })).toThrow('data: "./b/x.yaml" has the same slug "x" as another file');

    const nested = defineData({ files: { './data/a/x.json': { n: 1 }, './data/b/x.yaml': 'n: 2' }, slug: 'path', base: './data' });
    expect(nested.all().map((entry) => entry.slug)).toEqual(['a/x', 'b/x']);

    const custom = defineData({ files: { './a.json': { id: 'first' } }, slug: (_file, data) => (data as { id: string }).id });
    expect(custom.get('first')?.data).toEqual({ id: 'first' });
  });

  it('validates with a Standard Schema and types the data as its output', () => {
    const schema = z.object({ name: z.string(), role: z.string().default('writer') });
    const authors = defineData({ schema, files: { './authors/ana.json': { name: 'Ana' } } });

    expect(authors.get('ana')?.data).toEqual({ name: 'Ana', role: 'writer' });
    expectTypeOf(authors.all()).toEqualTypeOf<DataEntry<{ name: string; role: string }>[]>();
    expect(() => defineData({ schema, files: { './authors/bad.json': { name: 7 } } })).toThrow(/^\.\/authors\/bad\.json: data does not match the schema \(name: /);
  });

  it('refuses a schema that validates asynchronously', () => {
    const schema = z.object({ name: z.string() }).refine(async () => true);

    expect(() => defineData({ schema, files: { './a.json': { name: 'x' } } })).toThrow('./a.json: the schema validates asynchronously; use a synchronous schema');
  });

  it('freezes nothing it was given and returns a fresh list each time', () => {
    const data = defineData({ files: { './a.json': { n: 1 } } });

    data.all().pop();
    expect(data.all()).toHaveLength(1);
  });
});

describe('checkReferences', () => {
  const authors = defineData({ files: { './authors/ana.json': { name: 'Ana' }, './authors/bia.json': { name: 'Bia' } } });
  const postsOf = (frontmatter: Record<string, string>) =>
    defineCollection({
      schema: z.object({ title: z.string(), author: z.string().optional(), reviewers: z.array(z.string()).optional(), meta: z.object({ editor: z.string() }).optional() }),
      files: Object.fromEntries(Object.entries(frontmatter).map(([slug, yaml]) => [`./posts/${slug}.md`, `---\ntitle: T\n${yaml}\n---\nbody`])),
    });

  it('passes when every reference names an entry of the target, scalar or list, plain or nested', () => {
    const posts = postsOf({ one: 'author: ana\nreviewers: [ana, bia]\nmeta:\n  editor: bia', two: '' });

    expect(() =>
      checkReferences({
        name: 'posts',
        collection: posts,
        references: { author: { name: 'authors', to: authors }, reviewers: { name: 'authors', to: authors }, 'meta.editor': { name: 'authors', to: authors } },
      }),
    ).not.toThrow();
  });

  it('names the collection, the entry, the field and the missing slug', () => {
    const posts = postsOf({ one: 'author: carl' });

    expect(() => checkReferences({ name: 'posts', collection: posts, references: { author: { name: 'authors', to: authors } } })).toThrow(
      'content: posts "one": field "author" references "carl", which is not an entry of authors',
    );
  });

  it('reports every broken reference in one error, with the index inside a list', () => {
    const posts = postsOf({ one: 'author: carl\nreviewers: [ana, dan]', two: 'meta:\n  editor: eve' });
    const run = (): void =>
      checkReferences({
        name: 'posts',
        collection: posts,
        references: { author: { name: 'authors', to: authors }, reviewers: { name: 'authors', to: authors }, 'meta.editor': { name: 'authors', to: authors } },
      });

    expect(run).toThrow(/3 broken references/);
    expect(run).toThrow(/posts "one": field "author" references "carl", which is not an entry of authors/);
    expect(run).toThrow(/posts "one": field "reviewers\[1\]" references "dan", which is not an entry of authors/);
    expect(run).toThrow(/posts "two": field "meta\.editor" references "eve", which is not an entry of authors/);
  });

  it('refuses a reference that is not a slug or a list of slugs', () => {
    const data = defineData({ files: { './a.json': { author: 7 }, './b.json': { author: [null] } } });
    const run = (): void => checkReferences({ name: 'things', collection: data, references: { author: { name: 'authors', to: authors } } });

    expect(run).toThrow(/things "a": field "author" must be a slug \(a string\) or a list of slugs, got number/);
    expect(run).toThrow(/things "b": field "author\[0\]" must be a slug \(a string\) or a list of slugs, got null/);
  });

  it('lets a collection reference itself and checks its options', () => {
    const pages = defineData({ files: { './a.json': { next: 'b' }, './b.json': { next: 'a' } } });

    expect(() => checkReferences({ name: 'pages', collection: pages, references: { next: { name: 'pages', to: pages } } })).not.toThrow();
    expect(() => checkReferences({ name: 'pages', collection: pages, references: { next: {} as never } })).toThrow(
      'content: checkReferences: the reference "next" of pages needs `name` and `to` (a collection)',
    );
  });
});
