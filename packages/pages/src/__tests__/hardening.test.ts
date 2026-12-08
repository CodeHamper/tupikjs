import { h } from 'preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp, type StandardSchemaV1 } from '@tupik/core';
import { defineCollection } from '../content.js';
import { createPages, definePage } from '../index.js';

const anySchema = {
  '~standard': {
    version: 1,
    vendor: 'hardening-test',
    validate: (value: unknown) => ({ value }),
    jsonSchema: { output: () => ({ type: 'object', properties: { title: { type: 'string' }, draft: { type: 'boolean' } } }) },
  },
} as StandardSchemaV1<unknown, Record<string, unknown>>;

afterEach(() => vi.restoreAllMocks());

describe('inline global scripts', () => {
  it('escapes <!-- so the script cannot swallow the rest of the document', async () => {
    const page = definePage({ access: 'public', component: () => h('p', null, 'after') });
    const app = createApp().register(
      createPages({ pages: { '/pages/index.tsx': page }, head: { scripts: [{ inline: 'var a = "<!--<script>";' }] } }),
    );
    const body = await (await app.fetch(new Request('http://localhost/', { headers: { accept: 'text/html' } }))).text();
    expect(body).not.toContain('<!--');
    expect(body).toContain('var a = "<\\!--<script>";');
  });
});

describe('content slugs', () => {
  it('refuses a duplicate slug whatever the order of the draft', () => {
    const draft = '---\ntitle: d\ndraft: true\n---\n';
    const published = '---\ntitle: p\n---\n';
    expect(() => defineCollection({ schema: anySchema, files: { 'a/p.md': draft, 'b/p.md': published } })).toThrow('same slug "p"');
    expect(() => defineCollection({ schema: anySchema, files: { 'a/p.md': published, 'b/p.md': draft } })).toThrow('same slug "p"');
  });
});

describe('page failure log', () => {
  const failing = definePage({
    access: 'public',
    props: anySchema,
    load: () => {
      throw Object.assign(new Error('db down'), { token: 'secret-token' });
    },
    component: () => null,
  });

  it('logs the error name and message, not the error object', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await createApp().register(createPages({ pages: { '/pages/boom.tsx': failing } })).fetch(new Request('http://localhost/boom'));
    const logged = log.mock.calls.flat();
    expect(logged.every((value) => typeof value === 'string')).toBe(true);
    expect(logged.join(' ')).toContain('Error: db down');
    expect(logged.join(' ')).not.toContain('secret-token');
    expect(logged.join(' ')).not.toContain('hardening.test');
  });

  it('keeps the stack in dev', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await createApp().register(createPages({ pages: { '/pages/boom.tsx': failing }, dev: true })).fetch(new Request('http://localhost/boom'));
    expect(log.mock.calls.flat().join(' ')).toContain('hardening.test');
  });
});
