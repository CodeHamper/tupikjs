import { h } from 'preact';
import { describe, expect, it } from 'vitest';
import { createApp, type StandardSchemaV1 } from '@tupik/core';
import { createPages, definePage } from '../index.js';

type Props = Record<string, unknown>;

function objectSchema(properties: Record<string, unknown>): StandardSchemaV1<unknown, Props> {
  return {
    '~standard': {
      version: 1,
      vendor: 'pages-test',
      validate: (value) => ({ value: value as Props }),
      jsonSchema: { output: () => ({ type: 'object', properties }) },
    } as StandardSchemaV1<unknown, Props>['~standard'],
  };
}

const html = (path: string, method = 'GET') =>
  new Request('http://localhost' + path, { method, headers: { accept: 'text/html' } });

function slugPage(label: string) {
  return definePage({
    access: 'public',
    title: label,
    props: objectSchema({ slug: { type: 'string' } }),
    load: (ctx) => ({ slug: ctx.params.slug }),
    component: (props) => h('p', null, `${label}:${String(props.slug)}`),
  });
}

const docs = {
  '/pages/docs/[slug].tsx': { default: slugPage('bare') },
  '/pages/docs/[slug].md.tsx': { default: slugPage('md') },
  '/pages/docs/[slug].pt-BR.md.tsx': { default: slugPage('pt') },
};

describe('literal affixes around a parameter', () => {
  it('picks the most specific file and strips the affix from the parameter', async () => {
    const app = createApp().register(createPages({ pages: docs }));

    const bare = await app.fetch(html('/docs/hello'));
    expect(await bare.text()).toContain('<p>bare:hello</p>');
    const md = await app.fetch(html('/docs/hello.md'));
    expect(await md.text()).toContain('<p>md:hello</p>');
    const pt = await app.fetch(html('/docs/hello.pt-BR.md'));
    expect(await pt.text()).toContain('<p>pt:hello</p>');
  });

  it('falls back to the bare parameter for any other value', async () => {
    const app = createApp().register(createPages({ pages: docs }));

    const response = await app.fetch(html('/docs/hello.txt'));
    expect(response.status).toBe(200);
    expect(await response.text()).toContain('<p>bare:hello.txt</p>');
  });

  it('answers 404 when no file accepts the value', async () => {
    const app = createApp().register(
      createPages({
        pages: {
          '/pages/docs/[slug].md.tsx': { default: slugPage('md') },
          '/pages/docs/[slug].pt-BR.md.tsx': { default: slugPage('pt') },
        },
      }),
    );

    expect((await app.fetch(html('/docs/hello'))).status).toBe(404);
    expect((await app.fetch(html('/docs/hello.txt'))).status).toBe(404);
    expect((await app.fetch(html('/docs/.md'))).status).toBe(404);
    expect((await app.fetch(html('/docs/a%2Fb.md'))).status).toBe(404);
    expect((await app.fetch(html('/docs/a\\b.md'))).status).toBe(404);
  });

  it('serves HEAD and POST through the same dispatcher', async () => {
    const post = definePage({
      access: 'public',
      title: 'post',
      action: {
        input: objectSchema({ name: { type: 'string' } }),
        handle: (_ctx, input) => new Response(`posted:${String(input.name)}`),
      },
      component: () => h('p', null, 'post'),
    });
    const app = createApp().register(
      createPages({
        pages: {
          '/pages/docs/[slug].tsx': { default: slugPage('bare') },
          '/pages/docs/[slug].md.tsx': { default: post },
        },
      }),
    );

    const head = await app.fetch(html('/docs/hello.md', 'HEAD'));
    expect(head.status).toBe(200);
    expect(await head.text()).toBe('');

    const response = await app.fetch(
      new Request('http://localhost/docs/hello.md', {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: 'name=Ada',
      }),
    );
    expect(response.status).toBe(200);
    expect(await response.text()).toBe('posted:Ada');
  });

  it('keeps an extension path free of a trailing slash under trailingSlash always', async () => {
    const app = createApp().register(createPages({ pages: docs, trailingSlash: 'always' }));

    const redirect = await app.fetch(html('/docs/hello'));
    expect(redirect.status).toBe(308);
    expect(redirect.headers.get('location')).toBe('/docs/hello/');
    expect((await app.fetch(html('/docs/hello/'))).status).toBe(200);
    expect((await app.fetch(html('/docs/hello.md'))).status).toBe(200);
  });

  it('refuses files with different access rules in one group', () => {
    expect(() =>
      createPages({
        pages: {
          '/pages/docs/[slug].tsx': { default: slugPage('bare') },
          '/pages/docs/[slug].md.tsx': {
            default: definePage({ access: 'authenticated', component: () => null }),
          },
        },
      }),
    ).toThrow(/different `access` rules/);
  });

  it('refuses actions with different access rules in one group', () => {
    const action = (access: 'public' | 'authenticated') => ({
      input: objectSchema({ name: { type: 'string' } }),
      access,
      handle: () => undefined,
    });
    expect(() =>
      createPages({
        pages: {
          '/pages/docs/[slug].tsx': {
            default: definePage({ access: 'public', action: action('public'), component: () => null }),
          },
          '/pages/docs/[slug].md.tsx': {
            default: definePage({ access: 'public', action: action('authenticated'), component: () => null }),
          },
        },
      }),
    ).toThrow(/actions with different `access` rules/);
  });
});
