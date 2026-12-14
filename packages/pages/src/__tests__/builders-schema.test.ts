import { h } from 'preact';
import { afterEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import { classify, createApp, schemaDataClasses } from '@tupik/core';
import * as s from '@tupik/schema/builders';
import { defineCollection, defineData } from '../content.js';
import { createPages, definePage, type FormState, type PageAction } from '../index.js';

// The schema builders of @tupik/schema, the default way to declare a Pages schema. Zod is covered by the other suites.

afterEach(() => vi.restoreAllMocks());

const Post = s.object({
  title: s.string({ min: 1 }),
  date: s.string({ format: 'date' }),
  tags: s.array(s.string()).default([]),
  draft: s.boolean().default(false),
  subtitle: s.string().nullable(),
  editorNotes: s.string().optional().secret(),
});

describe('defineCollection with builders', () => {
  it('validates each file, applies the defaults and keeps the declared fields', () => {
    const posts = defineCollection({
      schema: Post,
      files: { 'hello.md': '---\ntitle: Hello\ndate: 2026-12-01\nsubtitle: A note\n---\nBody' },
    });

    expect(posts.get('hello')?.data).toEqual({ title: 'Hello', date: '2026-12-01', tags: [], draft: false, subtitle: 'A note' });
    expectTypeOf(posts.get('hello')?.data.tags).toEqualTypeOf<string[] | undefined>();
  });

  it('names the file and the field when the frontmatter does not match', () => {
    expect(() =>
      defineCollection({ schema: Post, files: { 'x/bad.md': '---\ntitle: T\ndate: soon\nsubtitle:\n---\n' } }),
    ).toThrow('x/bad.md: frontmatter does not match the schema (date: must be a date (YYYY-MM-DD))');
  });

  it('accepts a YAML key with no value only when the field is nullable', () => {
    const plain = s.object({ title: s.string(), subtitle: s.string() });

    expect(() => defineCollection({ schema: plain, files: { 'a.md': '---\ntitle: A\nsubtitle:\n---\n' } })).toThrow(
      'a.md: frontmatter does not match the schema (subtitle: must be a string)',
    );
    expect(defineCollection({ schema: Post, files: { 'a.md': '---\ntitle: A\ndate: 2026-12-01\nsubtitle:\n---\n' } }).get('a')?.data).toMatchObject({
      subtitle: null,
    });
  });

  it('cuts an undeclared field, or refuses it under unknownFields "error"', () => {
    const file = { 'news/hello.md': '---\ntitle: Hi\ndate: 2026-12-01\nsubtitle:\nstray: value\n---\nBody' };

    expect(() => defineCollection({ schema: Post, files: file, unknownFields: 'error' })).toThrow(
      /news\/hello\.md: frontmatter field "stray" is not declared in the schema/,
    );
    const posts = defineCollection({ schema: Post, files: file, unknownFields: 'strip' });
    expect(posts.get('hello')?.data).not.toHaveProperty('stray');
  });

  it('never returns a secret field in production, and throws for it in dev', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const file = { 'p.md': '---\ntitle: T\ndate: 2026-12-01\nsubtitle:\neditorNotes: private draft\n---\n' };

    const posts = defineCollection({ schema: Post, files: file });
    expect(posts.get('p')?.data).not.toHaveProperty('editorNotes');
    expect(JSON.stringify(posts.all())).not.toContain('private draft');
    expect(warn).toHaveBeenCalledOnce();
    expect(() => defineCollection({ schema: Post, files: file, dev: true })).toThrow(/p\.md: content returned the secret field "editorNotes"/);
  });
});

describe('defineData with builders', () => {
  const Author = s.object({ name: s.string({ min: 1 }), role: s.string().default('writer'), apiKey: s.string().optional().secret() });

  it('validates each file and applies the defaults', () => {
    const authors = defineData({ schema: Author, files: { './authors/ana.json': { name: 'Ana' } } });

    expect(authors.get('ana')?.data).toEqual({ name: 'Ana', role: 'writer' });
  });

  it('names the file when the data does not match', () => {
    expect(() => defineData({ schema: Author, files: { './authors/bad.json': { name: '' } } })).toThrow(
      /^\.\/authors\/bad\.json: data does not match the schema \(name: must have at least 1 character\)/,
    );
  });

  it('drops undeclared fields, since the builder object is closed; a secret field is declared, so it stays', () => {
    // defineData does not cut the data to the schema (its docs say the schema decides): an object built here
    // drops what it does not declare. `.secret()` only marks the field for page props and collections.
    const authors = defineData({ schema: Author, files: { './authors/ana.json': { name: 'Ana', apiKey: 'k-1', extra: true } } });

    expect(authors.get('ana')?.data).toEqual({ name: 'Ana', role: 'writer', apiKey: 'k-1' });
  });
});

describe('page props with builders', () => {
  const props = classify(
    s.object({ name: s.string(), email: s.string({ format: 'email' }), token: s.string().secret() }),
    { email: 'pii' },
  );

  it('keeps the classes of the fields', () => {
    expect(schemaDataClasses(props).pii).toEqual(['email']);
    expect(schemaDataClasses(props).secret).toEqual(['token']);
  });

  it('cuts the props to the declared fields and removes the secret one', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const page = definePage({
      access: 'public',
      props,
      load: () => ({ name: 'Ada', email: 'ada@example.com', token: 'private-token', extra: 'not declared' }),
      component: (value) => h('p', null, JSON.stringify(value)),
    });
    const app = createApp().register(createPages({ pages: { '/pages/profile.tsx': { default: page } } }));

    const html = await (await app.fetch(new Request('http://localhost/profile'))).text();

    expect(html).toContain('<p>{&quot;name&quot;:&quot;Ada&quot;,&quot;email&quot;:&quot;ada@example.com&quot;}</p>');
    expect(html).not.toContain('private-token');
    expect(html).not.toContain('not declared');
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('removed secret field "token"'));
  });
});

describe('action input with builders', () => {
  const input = s.object({
    email: s.string({ format: 'email' }),
    password: s.string({ min: 8 }).secret(),
    remember: s.boolean({ coerce: true }),
  });

  function showForm({ form }: { form?: FormState }) {
    return h('pre', null, JSON.stringify(form ?? null));
  }

  function appWith(handle: PageAction<typeof input>['handle']) {
    const page = definePage({ access: 'public', component: showForm, action: { input, handle } });
    return createApp().register(createPages({ pages: { '/pages/signin.tsx': { default: page } }, formLimit: 200 }));
  }

  function post(body: string): Request {
    return new Request('http://localhost/signin', {
      method: 'POST',
      body,
      headers: { 'content-type': 'application/x-www-form-urlencoded', origin: 'http://localhost' },
    });
  }

  async function formOf(response: Response): Promise<FormState> {
    const html = await response.text();
    const json = /<pre>(.*)<\/pre>/.exec(html)?.[1] ?? 'null';
    return JSON.parse(json.replace(/&quot;/g, '"').replace(/&#34;/g, '"')) as FormState;
  }

  it('passes the coerced values to the handler', async () => {
    const handle = vi.fn();
    await appWith(handle).fetch(post('email=a%40b.c&password=hunter2hunter2&remember=on'));

    expect(handle).toHaveBeenCalledWith(expect.anything(), { email: 'a@b.c', password: 'hunter2hunter2', remember: true });
  });

  it('a missing checkbox is false', async () => {
    const handle = vi.fn();
    await appWith(handle).fetch(post('email=a%40b.c&password=hunter2hunter2'));

    expect(handle).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ remember: false }));
  });

  it('renders the errors with 422 and never returns the secret value', async () => {
    const response = await appWith(vi.fn()).fetch(post('email=nope&password=short'));

    expect(response.status).toBe(422);
    const form = await formOf(response);
    expect(form.errors).toMatchObject({
      email: ['must be an email address'],
      password: ['must have at least 8 characters'],
    });
    expect(form.values).toMatchObject({ email: 'nope' });
    expect(form.values).not.toHaveProperty('password');
  });
});
