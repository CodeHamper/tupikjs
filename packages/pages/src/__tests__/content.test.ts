import { afterEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import { z } from 'zod';
import { classify } from '@tupik/core';
import type { StandardSchemaV1 } from '@tupik/core';
import { defineCollection, parseDocument, renderMarkdown } from '../content.js';

type Props = Record<string, unknown>;

/** Object schema exposing JSON Schema, with optional per-field data classes. */
function schemaOf(properties: Record<string, unknown>, validate?: (value: Props) => string | undefined): StandardSchemaV1<unknown, Props> {
  return {
    '~standard': {
      version: 1,
      vendor: 'content-test',
      validate: (value) => {
        const problem = validate?.(value as Props);
        return problem === undefined ? { value: value as Props } : { issues: [{ message: problem, path: ['title'] }] };
      },
      jsonSchema: { output: () => ({ type: 'object', properties }) },
    },
  } as StandardSchemaV1<unknown, Props>;
}

const postSchema = classify(schemaOf(
  { title: { type: 'string' }, date: { type: 'string' }, draft: { type: 'boolean' }, email: { type: 'string' } },
  (value) => (typeof value['title'] === 'string' ? undefined : 'Required'),
), { email: 'pii' });

afterEach(() => vi.restoreAllMocks());

describe('parseDocument', () => {
  it('reads the supported YAML subset', () => {
    const source = [
      '---',
      '# comment',
      'title: Hello, world',
      'quoted: "a \\"b\\" \\n c"',
      "single: 'it''s'",
      'n: 42',
      'f: -1.5',
      'yes: true',
      'no: false',
      'nothing: null',
      'tilde: ~',
      'empty:',
      'inline: [a, "b, c", 3]',
      'none: []',
      'tags:',
      '  - one',
      '  - "two"',
      '---',
      'Body',
    ].join('\r\n');
    const { data, body } = parseDocument(`\uFEFF${source}`, 'a.md');

    expect(data).toEqual({
      title: 'Hello, world',
      quoted: 'a "b" \n c',
      single: "it's",
      n: 42,
      f: -1.5,
      yes: true,
      no: false,
      nothing: null,
      tilde: null,
      empty: null,
      inline: ['a', 'b, c', 3],
      none: [],
      tags: ['one', 'two'],
    });
    expect(body).toBe('Body');
  });

  it('reads nested maps and lists of objects as they are', () => {
    const source = [
      '---',
      'pronuncia:',
      '  I am a student: ai ém a ISTUdent',
      '  "She: is": xí iz RÉpi',
      'exercicios:',
      '  - pergunta: Complete ___',
      '    opcoes: [am, is, are]',
      '    correta: 0',
      '  - { pergunta: Traduza, aceitas: ["I am tired", "I\'m tired"] }',
      'elenco:',
      '  - { id: ana, nome: Ana, tom: azul }',
      '---',
    ].join('\n');

    expect(parseDocument(source, 'a.md').data).toEqual({
      pronuncia: { 'I am a student': 'ai ém a ISTUdent', 'She: is': 'xí iz RÉpi' },
      exercicios: [
        { pergunta: 'Complete ___', opcoes: ['am', 'is', 'are'], correta: 0 },
        { pergunta: 'Traduza', aceitas: ['I am tired', "I'm tired"] },
      ],
      elenco: [{ id: 'ana', nome: 'Ana', tom: 'azul' }],
    });
  });

  it('keeps dates and YAML 1.1 booleans as strings (core schema)', () => {
    expect(parseDocument('---\ndate: 2026-12-09\nno: no\non: on\nyes: Yes\nhex: 0x1F\n---', 'a.md').data).toEqual({
      date: '2026-12-09',
      no: 'no',
      on: 'on',
      yes: 'Yes',
      hex: 31,
    });
  });

  it('reuses a node with an alias, within the limit', () => {
    expect(parseDocument('---\nbase: &b [1, 2]\nextra: *b\n---', 'a.md').data).toEqual({ base: [1, 2], extra: [1, 2] });
  });

  it('treats a file without frontmatter as body only', () => {
    expect(parseDocument('# Hi', 'a.md')).toEqual({ data: {}, body: '# Hi' });
  });

  it('reads an empty frontmatter block as no fields', () => {
    expect(parseDocument('---\n# only a comment\n---\nBody', 'a.md')).toEqual({ data: {}, body: 'Body' });
  });

  it.each([
    ['---\ntitle: x\nbody', 'a.md:1: the frontmatter block is not closed'],
    ['---\nx: {\n---', 'a.md:2: '],
    ['---\na: 1\na: 2\n---', 'a.md:3: Map keys must be unique'],
    ['---\n__proto__: 1\n---', 'a.md:2: key "__proto__" is not allowed'],
    ['---\n1: one\n---', 'a.md:2: frontmatter keys must be strings'],
    ['---\nnest: {1: x}\n---', 'a.md:2: frontmatter keys must be strings'],
    ['---\n? [a]\n: x\n---', 'a.md:2: frontmatter keys must be strings'],
    ['---\nx: !!binary aGk=\n---', 'a.md:2: YAML tags are not allowed (tag:yaml.org,2002:binary)'],
    ['---\nx: !custom 1\n---', 'a.md:2: Unresolved tag: !custom'],
    ['---\nx: .inf\n---', 'a.md:2: .inf and .nan are not allowed'],
    ['---\nx: .nan\n---', 'a.md:2: .inf and .nan are not allowed'],
    ['---\n- a\n- b\n---', 'a.md:2: the frontmatter must be a map'],
    ['---\njust text\n---', 'a.md:2: the frontmatter must be a map'],
    ['---\na: [1, 2\n---', 'a.md:2: '],
    ['---\na: "open\n---', 'a.md:2: '],
    ['---\nx: 1\n  y: 2\n---', 'a.md:2: '],
    ['---\na: &a [1, 2]\nb: &b [*a, *a, *a, *a, *a, *a, *a, *a, *a, *a]\nc: &c [*b, *b, *b, *b, *b, *b, *b, *b, *b, *b]\nd: [*c, *c, *c, *c, *c, *c, *c, *c, *c, *c, *c, *c, *c, *c, *c, *c, *c, *c, *c, *c, *c, *c]\n---', 'a.md:2: Excessive alias count'],
  ])('rejects %j', (source, message) => {
    expect(() => parseDocument(source, 'a.md')).toThrow(message);
  });
});

describe('defineCollection', () => {
  const files = {
    './content/blog/b-second.md': '---\ntitle: Second\ndate: 2026-02-01\n---\nSecond *body*',
    './content/blog/a-first.md': '---\ntitle: First\ndate: 2026-01-01\n---\nFirst',
    './content/blog/c-third.md': '---\ntitle: Third\ndate: 2026-03-01\nextra: dropped\nemail: a@b.co\n---\nThird',
    './content/blog/d-draft.markdown': '---\ntitle: Draft\ndate: 2026-04-01\ndraft: true\n---\nDraft',
  };

  it('sorts newest first, uses file names as slugs and cuts undeclared fields', () => {
    const posts = defineCollection({ schema: postSchema, files });

    expect(posts.all().map((entry) => entry.slug)).toEqual(['c-third', 'b-second', 'a-first']);
    expect(posts.get('c-third')?.data).toEqual({ title: 'Third', date: '2026-03-01', email: 'a@b.co' });
    expect(posts.get('b-second')?.html).toBe('<p>Second <em>body</em></p>');
    expect(posts.get('nope')).toBeUndefined();
  });

  it('keeps the Markdown body without the frontmatter, with or without a custom renderer', () => {
    const source = '---\r\ntitle: Raw\r\n---\r\n# Hi\r\n\r\n<details>x</details>';
    const builtIn = defineCollection({ schema: postSchema, files: { 'raw.md': source } });
    const custom = defineCollection({ schema: postSchema, files: { 'raw.md': source }, render: () => '<p>custom</p>' });

    expect(builtIn.get('raw')?.body).toBe('# Hi\n\n<details>x</details>');
    expect(builtIn.get('raw')?.html).not.toContain('<details>');
    expect(custom.get('raw')?.body).toBe('# Hi\n\n<details>x</details>');
  });

  it('passes each file path and slug to the Markdown inline transform, with a fresh seen set per entry', () => {
    const calls: string[] = [];
    const terms = defineCollection({
      schema: postSchema,
      files: {
        '../src/content/events/1958.md': '---\ntitle: Event\n---\n# Router\n\nThe router.',
        '../src/content/terms/router.md': '---\ntitle: Term\n---\nThe router.',
      },
      markdown: {
        path: 'ignored.md',
        transformInline: (source, context) => {
          calls.push(`${context.path ?? ''}|${context.slug ?? ''}|${String(context.heading)}`);
          if (context.heading || context.slug === 'router' || context.seen.has('router')) return source;
          context.seen.add('router');
          return source.replace('router', `[router](/terms/router?from=${encodeURIComponent(context.path ?? '')})`);
        },
      },
    });

    expect(calls).toEqual([
      '../src/content/events/1958.md|1958|true',
      '../src/content/events/1958.md|1958|false',
      '../src/content/terms/router.md|router|false',
    ]);
    expect(terms.get('1958')?.html).toBe(
      '<h1 id="router">Router</h1>\n<p>The <a href="/terms/router?from=..%2Fsrc%2Fcontent%2Fevents%2F1958.md">router</a>.</p>',
    );
    expect(terms.get('router')?.html).toBe('<p>The router.</p>');
  });

  it('leaves drafts out unless asked', () => {
    expect(defineCollection({ schema: postSchema, files }).get('d-draft')).toBeUndefined();
    expect(defineCollection({ schema: postSchema, files, drafts: true }).get('d-draft')?.data['title']).toBe('Draft');
  });

  it('sorts by slug without dates and uses a custom renderer', () => {
    const posts = defineCollection({
      schema: schemaOf({ title: { type: 'string' } }),
      files: { 'z.md': 'Z', 'a.md': 'A', 'm.md': 'M' },
      render: (body) => `<x>${body}</x>`,
    });

    expect(posts.all().map((entry) => entry.slug)).toEqual(['a', 'm', 'z']);
    expect(posts.get('a')?.html).toBe('<x>A</x>');
  });

  it('names the file when the frontmatter does not match the schema', () => {
    expect(() => defineCollection({ schema: postSchema, files: { 'x/bad.md': '---\ndate: 1\n---\n' } })).toThrow(
      'x/bad.md: frontmatter does not match the schema (title: Required)',
    );
  });

  it('names the file for syntax errors and duplicate slugs', () => {
    expect(() => defineCollection({ schema: postSchema, files: { 'x/bad.md': '---\nx: {\n---' } })).toThrow('x/bad.md:2');
    expect(() => defineCollection({ schema: postSchema, files: { 'a/p.md': '---\ntitle: a\n---', 'b/p.md': '---\ntitle: b\n---' } })).toThrow(
      'same slug "p"',
    );
  });

  it('rejects an asynchronous schema', () => {
    const asyncSchema = {
      '~standard': { version: 1, vendor: 't', validate: () => Promise.resolve({ value: {} }), jsonSchema: { output: () => ({ type: 'object', properties: { a: {} } }) } },
    } as unknown as StandardSchemaV1;

    expect(() => defineCollection({ schema: asyncSchema, files: { 'a.md': '' } })).toThrow('a.md: the schema validates asynchronously');
  });

  it('rejects a schema without a field list', () => {
    const bare = { '~standard': { version: 1, vendor: 't', validate: (v: unknown) => ({ value: v }) } } as StandardSchemaV1;

    expect(() => defineCollection({ schema: bare, files: {} })).toThrow('no field list');
  });

  describe('secret fields', () => {
    const secretSchema = classify(schemaOf({ title: { type: 'string' }, token: { type: 'string' } }), { token: 'secret' });
    const secretFiles = { 'p.md': '---\ntitle: T\ntoken: abc\n---\nBody' };

    it('throws in dev, naming the file', () => {
      expect(() => defineCollection({ schema: secretSchema, files: secretFiles, dev: true })).toThrow(/p\.md: content returned the secret field "token"/);
    });

    it('removes them in production', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      const posts = defineCollection({ schema: secretSchema, files: secretFiles });

      expect(posts.get('p')?.data).toEqual({ title: 'T' });
      expect(warn).toHaveBeenCalledOnce();
    });
  });
});

describe('renderMarkdown', () => {
  it('renders the supported blocks and inline syntax', () => {
    const html = renderMarkdown(
      [
        '# Title #',
        '',
        'Some **bold**, *em*, __strong__, _under_ and `a < b` with [link](https://x.dev/a?b=1&c=2).',
        'Second line',
        '',
        '- one',
        '* two',
        '',
        '1. first',
        '2) second',
        '',
        '> quoted',
        '> text',
        '',
        '```ts',
        'const a = "<b>";',
        '```',
        '',
        '[rel](./a) [anchor](#top) [mail](mailto:a@b.co)',
      ].join('\n'),
    );

    expect(html).toBe(
      [
        '<h1>Title</h1>',
        '<p>Some <strong>bold</strong>, <em>em</em>, <strong>strong</strong>, <em>under</em> and <code>a &#60; b</code> with <a href="https://x.dev/a?b=1&#38;c=2">link</a>.\nSecond line</p>',
        '<ul><li>one</li><li>two</li></ul>',
        '<ol><li>first</li><li>second</li></ol>',
        '<blockquote><p>quoted\ntext</p></blockquote>',
        '<pre><code class="language-ts">const a = &#34;&#60;b&#62;&#34;;</code></pre>',
        '<p><a href="./a">rel</a> <a href="#top">anchor</a> <a href="mailto:a@b.co">mail</a></p>',
      ].join('\n'),
    );
  });

  it('escapes raw HTML everywhere', () => {
    const html = renderMarkdown('<script>alert(1)</script>\n\n# <img src=x onerror=alert(1)>\n\n- <b>x</b>\n\n> <iframe>\n\n`<script>`');

    // The whole output, so any raw tag, whatever its case or the space after its name, fails the test.
    expect(html).toBe(
      [
        '<p>&#60;script&#62;alert(1)&#60;/script&#62;</p>',
        '<h1>&#60;img src=x onerror=alert(1)&#62;</h1>',
        '<ul><li>&#60;b&#62;x&#60;/b&#62;</li></ul>',
        '<blockquote><p>&#60;iframe&#62;</p></blockquote>',
        '<p><code>&#60;script&#62;</code></p>',
      ].join('\n'),
    );
    // Only the tags Markdown itself writes; every `<` of the source became `&#60;`.
    expect(new Set([...html.matchAll(/<\/?([^\s/>]+)/g)].map((match) => match[1]))).toEqual(new Set(['p', 'h1', 'ul', 'li', 'blockquote', 'code']));
    expect(html).toContain('&#60;script&#62;alert(1)&#60;/script&#62;');
  });

  it.each([
    '[x](javascript:alert(1))',
    '[x](JaVaScRiPt:alert(1))',
    '[x](data:text/html,<script>alert(1)</script>)',
    '[x](vbscript:msgbox)',
    '[x](java\tscript:alert(1))',
    '[x](file:///etc/passwd)',
  ])('drops the href of %s', (source) => {
    const html = renderMarkdown(source);

    expect(html).not.toContain('href');
    expect(html).toContain('x');
  });

  it('cannot break out of the href attribute', () => {
    const html = renderMarkdown('[x](https://a.dev/"onmouseover="alert(1))');

    expect(html).toContain('href="https://a.dev/&#34;onmouseover=&#34;alert(1)"');
    expect(html).not.toContain('"onmouseover');
  });

  it('drops a fence language that is not made of word characters', () => {
    expect(renderMarkdown('```a"b\ncode\n```')).toBe('<pre><code>code</code></pre>');
  });

  it('handles an unclosed fence and empty input', () => {
    expect(renderMarkdown('```js\nlet a')).toBe('<pre><code class="language-js">let a</code></pre>');
    expect(renderMarkdown('')).toBe('');
  });
});

describe('collection Markdown options', () => {
  it('renders heading ids and exposes the table of contents of each entry', () => {
    const posts = defineCollection({
      schema: postSchema,
      files: { 'guide.md': '---\ntitle: Guide\n---\n# Intro\n\n## Install\n' },
      markdown: { headingIds: true },
    });

    const entry = posts.get('guide');

    expect(entry?.html).toContain('<h1 id="intro">Intro</h1>');
    expect(entry?.toc).toEqual([
      { depth: 1, id: 'intro', text: 'Intro' },
      { depth: 2, id: 'install', text: 'Install' },
    ]);
  });

  it('honors headingIds: false while the toc keeps its ids', () => {
    const posts = defineCollection({
      schema: postSchema,
      files: { 'guide.md': '---\ntitle: Guide\n---\n# Intro\n' },
      markdown: { headingIds: false },
    });

    const entry = posts.get('guide');

    expect(entry?.html).toBe('<h1>Intro</h1>');
    expect(entry?.toc).toEqual([{ depth: 1, id: 'intro', text: 'Intro' }]);
  });

  it('takes the markdown options from the entry when markdown is a function', () => {
    const schema = schemaOf({ title: { type: 'string' }, pronuncia: { type: 'object' } }, (value) =>
      typeof value['title'] === 'string' ? undefined : 'Required',
    );
    const calls: { slug: string; path: string; title: unknown }[] = [];
    const lessons = defineCollection({
      schema,
      files: { 'licoes/run.md': '---\ntitle: Run\npronuncia:\n  run: RÂN\n---\nSay `run` and `walk` now.' },
      markdown: ({ slug, data, path }) => {
        calls.push({ slug, path, title: data['title'] });
        const dictionary = (data['pronuncia'] ?? {}) as Record<string, string>;
        return {
          transformCodeSpan: (code) => {
            const som = dictionary[code];
            return som === undefined ? undefined : `<span class="ing-frase"><code>${code}</code><span class="ing-som">${som}</span></span>`;
          },
        };
      },
    });

    expect(calls).toEqual([{ slug: 'run', path: 'licoes/run.md', title: 'Run' }]);
    expect(lessons.get('run')?.html).toBe(
      '<p>Say <span class="ing-frase"><code>run</code><span class="ing-som">RÂN</span></span> and <code>walk</code> now.</p>',
    );
  });

  it('leaves the toc empty with a custom renderer that returns a string', () => {
    const posts = defineCollection({
      schema: postSchema,
      files: { 'guide.md': '---\ntitle: Guide\n---\n# Intro\n' },
      render: (body) => `<article>${body}</article>`,
    });

    expect(posts.get('guide')?.html).toBe('<article># Intro\n</article>');
    expect(posts.get('guide')?.toc).toEqual([]);
  });
});

describe('unknownFields', () => {
  const schema = schemaOf({ title: { type: 'string' } });
  const file = { 'news/hello.md': '---\ntitle: Hi\nstray: value\n---\nBody' };

  it('throws under "error", naming the file and the field', () => {
    expect(() => defineCollection({ schema, files: file, unknownFields: 'error' })).toThrow(
      /news\/hello\.md: frontmatter field "stray" is not declared in the schema/,
    );
  });

  it('cuts the field silently under "strip"', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const posts = defineCollection({ schema, files: file, unknownFields: 'strip' });

    expect(posts.get('hello')?.data).toEqual({ title: 'Hi' });
    expect(warn).not.toHaveBeenCalled();
  });

  it('defaults to "error" in dev and "strip" in production', () => {
    expect(() => defineCollection({ schema, files: file, dev: true })).toThrow(/stray/);
    expect(defineCollection({ schema, files: file }).get('hello')?.data).toEqual({ title: 'Hi' });
  });

  it('accepts declared fields, and draft, under "error"', () => {
    const posts = defineCollection({
      schema: schemaOf({ title: { type: 'string' }, draft: { type: 'boolean' } }),
      files: { 'a.md': '---\ntitle: A\ndraft: true\n---\n', 'b.md': '---\ntitle: B\n---\n' },
      unknownFields: 'error',
      drafts: true,
    });

    expect(posts.all().map((entry) => entry.slug)).toEqual(['a', 'b']);
  });

  it('keeps the secret rule for a secret field under "error": it is cut, not reported as undeclared', () => {
    const secretSchema = classify(schemaOf({ title: { type: 'string' }, token: { type: 'string' } }), { token: 'secret' });
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    expect(defineCollection({ schema: secretSchema, files: { 'p.md': '---\ntitle: T\ntoken: abc\n---\n' }, unknownFields: 'error' }).get('p')?.data).toEqual({
      title: 'T',
    });
  });
});

describe('custom render return shapes', () => {
  const heading = { depth: 2, id: 'install', text: 'Install' };

  it('takes a plain string, with an empty toc', () => {
    const posts = defineCollection({ schema: postSchema, files: { 'a.md': '---\ntitle: A\n---\n## Install' }, render: () => '<h2>Install</h2>' });

    expect(posts.get('a')).toMatchObject({ html: '<h2>Install</h2>', toc: [] });
  });

  it('takes { html, toc } and exposes the toc the renderer returned', () => {
    const posts = defineCollection({
      schema: postSchema,
      files: { 'a.md': '---\ntitle: A\n---\n## Install' },
      render: () => ({ html: '<h2 id="install">Install</h2>', toc: [heading] }),
    });

    expect(posts.get('a')).toMatchObject({ html: '<h2 id="install">Install</h2>', toc: [heading] });
  });

  it('treats a { html } without toc as an empty toc', () => {
    const posts = defineCollection({ schema: postSchema, files: { 'a.md': '---\ntitle: A\n---\n' }, render: () => ({ html: '<p>x</p>' }) });

    expect(posts.get('a')).toMatchObject({ html: '<p>x</p>', toc: [] });
  });
});

/** Zod exposes no JSON Schema on its Standard Schema interface, so the collection gets one from the converter. */
const zodConverter = (schema: StandardSchemaV1) => (schema instanceof z.ZodType ? z.toJSONSchema(schema, { io: 'output', unrepresentable: 'any' }) : undefined);

const lessonSchema = z.object({
  titulo: z.string(),
  revisao: z.number().default(1),
  pronuncia: z.record(z.string(), z.string()),
  exercicios: z.array(
    z.union([
      z.object({ pergunta: z.string(), opcoes: z.array(z.string()), correta: z.number() }),
      z.object({ pergunta: z.string(), aceitas: z.array(z.string()) }),
    ]),
  ),
  elenco: z.array(z.object({ id: z.string(), nome: z.string(), ttsVoice: z.string().optional() })),
});

describe('nested frontmatter validated by Zod', () => {
  const lesson = [
    '---',
    'titulo: Verbo to be',
    'pronuncia:',
    '  I am a student: ai ém a ISTUdent',
    'exercicios:',
    '  - pergunta: Complete ___',
    '    opcoes: [am, is, are]',
    '    correta: 0',
    '    explicacao: Com I usamos am.',
    '  - pergunta: Traduza',
    '    aceitas: ["I am tired", "I\'m tired"]',
    'elenco:',
    '  - { id: ana, nome: Ana, ttsVoice: en-US-AriaNeural }',
    '  - { id: bob, nome: Bob }',
    '---',
    'Body',
  ].join('\n');

  it('reaches data intact, with the schema defaults and the declared shape of each union member', () => {
    const lessons = defineCollection({
      schema: lessonSchema,
      files: { 'verbo-to-be.md': lesson },
      schemaConverter: zodConverter,
    });

    expect(lessons.get('verbo-to-be')?.data).toEqual({
      titulo: 'Verbo to be',
      revisao: 1,
      pronuncia: { 'I am a student': 'ai ém a ISTUdent' },
      exercicios: [
        { pergunta: 'Complete ___', opcoes: ['am', 'is', 'are'], correta: 0 },
        { pergunta: 'Traduza', aceitas: ['I am tired', "I'm tired"] },
      ],
      elenco: [
        { id: 'ana', nome: 'Ana', ttsVoice: 'en-US-AriaNeural' },
        { id: 'bob', nome: 'Bob' },
      ],
    });
  });

  it('reports the path of an invalid nested field with the file name', () => {
    const broken = lesson.replace('correta: 0', 'correta: zero');

    expect(() => defineCollection({ schema: lessonSchema, files: { 'x/verbo.md': broken }, schemaConverter: zodConverter })).toThrow(
      'x/verbo.md: frontmatter does not match the schema',
    );
  });

  it('keeps the top-level unknown-field check with nested values', () => {
    expect(() =>
      defineCollection({ schema: lessonSchema, files: { 'v.md': lesson.replace('titulo:', 'extra: 1\ntitulo:') }, unknownFields: 'error', schemaConverter: zodConverter }),
    ).toThrow('v.md: frontmatter field "extra" is not declared in the schema');
  });
});

describe('render context', () => {
  const pronunciationSchema = z.object({ titulo: z.string(), revisao: z.number().default(1), pronuncia: z.record(z.string(), z.string()), reviewer: z.string() });
  const secretLesson = classify(pronunciationSchema, { reviewer: 'secret' });
  const files = {
    'verbo.md': '---\ntitulo: Verbo\npronuncia:\n  am: ém\nreviewer: Ana\nundeclared: 1\n---\nTexto',
  };

  it('passes the slug and the validated, cut data, with defaults and without secret fields', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const seen: { slug: string; data: unknown }[] = [];
    defineCollection({
      schema: secretLesson,
      files,
      schemaConverter: zodConverter,
      render: (body, context) => {
        seen.push({ slug: context.slug, data: context.data });
        return body;
      },
    });

    expect(seen).toEqual([{ slug: 'verbo', data: { titulo: 'Verbo', revisao: 1, pronuncia: { am: 'ém' } } }]);
    expect(warn).toHaveBeenCalledOnce();
  });

  it('types context.data from the schema output', () => {
    defineCollection({
      schema: lessonSchema,
      files: {},
      schemaConverter: zodConverter,
      render: (_body, context) => {
        expectTypeOf(context.slug).toEqualTypeOf<string>();
        expectTypeOf(context.data.pronuncia).toEqualTypeOf<Record<string, string>>();
        expectTypeOf(context.data.revisao).toEqualTypeOf<number>();
        return '';
      },
    });
  });

  it('lets a custom renderer use the frontmatter as options', () => {
    const lessons = defineCollection({
      schema: secretLesson,
      files,
      schemaConverter: zodConverter,
      render: (body, { data }) => {
        const words = Object.entries(data.pronuncia).map(([word, sound]) => `${word}=${sound}`);
        return `<p data-pronuncia="${words.join(' ')}">${body}</p>`;
      },
    });

    expect(lessons.get('verbo')?.html).toBe('<p data-pronuncia="am=ém">Texto</p>');
  });
});

describe('collection slugs', () => {
  const doc = (title: string): string => `---\ntitle: ${title}\n---\nBody`;
  const nested = { './content/docs/guide/intro.md': doc('Guide'), './content/docs/api/intro.md': doc('Api'), './content/docs/start.md': doc('Start') };

  it('uses the file name by default, so the same name in two folders is still an error', () => {
    expect(() => defineCollection({ schema: postSchema, files: nested })).toThrow('same slug "intro"');
    expect(() => defineCollection({ schema: postSchema, files: nested, slug: 'basename' })).toThrow('same slug "intro"');
  });

  it('uses the path without its extension under "path"', () => {
    const collection = defineCollection({ schema: postSchema, files: nested, slug: 'path' });

    expect(collection.all().map((entry) => entry.slug)).toEqual(['content/docs/api/intro', 'content/docs/guide/intro', 'content/docs/start']);
    expect(collection.get('content/docs/guide/intro')?.data['title']).toBe('Guide');
  });

  it('removes `base` from the path first', () => {
    for (const base of ['./content/docs', './content/docs/', 'content/docs', '/content/docs/']) {
      const collection = defineCollection({ schema: postSchema, files: nested, slug: 'path', base });
      expect(collection.all().map((entry) => entry.slug)).toEqual(['api/intro', 'guide/intro', 'start']);
    }
  });

  it('never leaves `../`, `./`, a leading slash or a backslash in a path slug', () => {
    const files = { '../content/a/one.md': doc('One'), '/abs/two.markdown': doc('Two'), '..\\win\\three.MD': doc('Three'), '../../up/./four.md': doc('Four') };
    const collection = defineCollection({ schema: postSchema, files, slug: 'path' });

    expect(collection.all().map((entry) => entry.slug)).toEqual(['abs/two', 'content/a/one', 'up/four', 'win/three']);
  });

  it('names the file that is not under `base`, and rejects `base` without "path"', () => {
    expect(() => defineCollection({ schema: postSchema, files: nested, slug: 'path', base: './content/blog' })).toThrow(
      'content: "./content/docs/guide/intro.md" is not under base "./content/blog"',
    );
    expect(() => defineCollection({ schema: postSchema, files: nested, slug: 'path', base: './content/do' })).toThrow('is not under base');
    expect(() => defineCollection({ schema: postSchema, files: {}, base: './content' })).toThrow("content: `base` only applies with slug: 'path'");
  });

  it('still reports two files that end in the same path slug', () => {
    const files = { './a/x.md': doc('One'), './a/x.markdown': doc('Two') };
    expect(() => defineCollection({ schema: postSchema, files, slug: 'path' })).toThrow('same slug "a/x"');
  });

  it('takes a function of the file and its raw frontmatter', () => {
    const calls: [string, unknown][] = [];
    const collection = defineCollection({
      schema: postSchema,
      files: { './en/intro.md': '---\ntitle: Intro\nlang: en\n---\nBody', './pt/intro.md': '---\ntitle: Intro\nlang: pt\n---\nBody' },
      slug: (file, data) => {
        calls.push([file, data]);
        return `${String((data as { lang: string }).lang)}-intro`;
      },
    });

    expect(collection.all().map((entry) => entry.slug)).toEqual(['en-intro', 'pt-intro']);
    expect(calls[0]).toEqual(['./en/intro.md', { title: 'Intro', lang: 'en' }]);
  });

  it('rejects a slug function that returns anything but a non-empty string, naming the file', () => {
    const files = { './a.md': doc('A') };
    expect(() => defineCollection({ schema: postSchema, files, slug: () => '' })).toThrow('content: "./a.md": the `slug` function must return a non-empty string, got ""');
    expect(() => defineCollection({ schema: postSchema, files, slug: (() => 7) as unknown as () => string })).toThrow('must return a non-empty string, got number');
    expect(() => defineCollection({ schema: postSchema, files, slug: 'folder' as 'path' })).toThrow("content: `slug` must be 'basename', 'path' or a function");
  });

  it('hands the chosen slug to the renderer and the Markdown options', () => {
    const slugs: (string | undefined)[] = [];
    defineCollection({
      schema: postSchema,
      files: nested,
      slug: 'path',
      base: './content/docs',
      markdown: { transformInline: (source, context) => (slugs.push(context.slug), source) },
    });

    expect(slugs.sort()).toEqual(['api/intro', 'guide/intro', 'start']);
  });
});

describe('collection files', () => {
  it('accepts the untyped record import.meta.glob returns', () => {
    const files: Record<string, unknown> = { './a.md': '---\ntitle: A\n---\nBody' };

    expect(defineCollection({ schema: postSchema, files }).get('a')?.data['title']).toBe('A');
  });

  it('names the file and the type received when a value is not text', () => {
    const cases: [unknown, string][] = [
      [{ default: 'x' }, 'object'],
      [() => Promise.resolve('x'), 'function'],
      [null, 'null'],
      [['x'], 'array'],
      [7, 'number'],
      [undefined, 'undefined'],
    ];
    for (const [value, type] of cases) {
      expect(() => defineCollection({ schema: postSchema, files: { './ok.md': '---\ntitle: A\n---\n', './bad.md': value } })).toThrow(
        `content: "./bad.md" must be the text of the file (a string), got ${type}`,
      );
    }
  });

  it('points at the glob options that give text', () => {
    expect(() => defineCollection({ schema: postSchema, files: { './bad.md': () => Promise.resolve('x') } })).toThrow("query: '?raw', import: 'default', eager: true");
  });
});
