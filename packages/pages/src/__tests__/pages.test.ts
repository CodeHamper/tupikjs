import { h } from 'preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp, classify, type StandardSchemaV1 } from '@tupik/core';
import { createPages, definePage } from '../index.js';

type Props = Record<string, unknown>;

type JsonStandardSchema<T> = StandardSchemaV1<unknown, T> & {
  readonly '~standard': StandardSchemaV1<unknown, T>['~standard'] & {
    readonly jsonSchema: {
      readonly output: (options: { readonly target: string }) => Record<string, unknown>;
    };
  };
};

function asRecord(value: unknown): Props {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return {};
  return value as Props;
}

function objectSchema(properties: Record<string, unknown>): JsonStandardSchema<Props> {
  return {
    '~standard': {
      version: 1,
      vendor: 'pages-test',
      validate: (value) => ({ value: asRecord(value) }),
      jsonSchema: {
        output: () => ({ type: 'object', properties }),
      },
    },
  };
}

afterEach(() => vi.restoreAllMocks());

describe('createPages', () => {
  it('serves a public page as HTML', async () => {
    const page = definePage({
      access: 'public',
      component: () => h('h1', null, 'Welcome'),
    });
    const app = createApp().register(createPages({ pages: { '/pages/index.tsx': { default: page } } }));

    const response = await app.fetch(new Request('http://localhost/'));

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('text/html');
    expect(await response.text()).toContain('<h1>Welcome</h1>');
  });

  it('requires a principal for authenticated pages', async () => {
    const page = definePage({
      access: 'authenticated',
      component: () => h('h1', null, 'Private'),
    });
    const module = createPages({ pages: { '/pages/private.tsx': { default: page } } });
    const anonymous = createApp({ authenticate: () => null }).register(module);
    const authenticated = createApp({ authenticate: () => ({ id: 'user-1' }) }).register(module);

    expect((await anonymous.fetch(new Request('http://localhost/private'))).status).toBe(401);
    const response = await authenticated.fetch(new Request('http://localhost/private'));
    expect(response.status).toBe(200);
    expect(await response.text()).toContain('<h1>Private</h1>');
  });

  it('cuts undeclared loader fields before rendering the component', async () => {
    const props = objectSchema({ name: { type: 'string' } });
    const page = definePage({
      access: 'public',
      props,
      load: () => ({ name: 'Ada', extra: 'not exposed' }),
      component: (value) => h('p', null, JSON.stringify(value)),
    });
    const app = createApp().register(createPages({ pages: { '/pages/profile.tsx': { default: page } } }));

    const html = await (await app.fetch(new Request('http://localhost/profile'))).text();

    expect(html).toContain('<p>{&quot;name&quot;:&quot;Ada&quot;}</p>');
    expect(html).not.toContain('not exposed');
  });

  it('removes classified secrets in production and warns', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const props = classify(objectSchema({ name: { type: 'string' }, token: { type: 'string' } }), { token: 'secret' });
    const page = definePage({
      access: 'public',
      props,
      load: () => ({ name: 'Ada', token: 'private-token' }),
      component: (value) => h('p', null, JSON.stringify(value)),
    });
    const app = createApp().register(createPages({ pages: { '/pages/profile.tsx': { default: page } } }));

    const html = await (await app.fetch(new Request('http://localhost/profile'))).text();

    expect(html).toContain('<p>{&quot;name&quot;:&quot;Ada&quot;}</p>');
    expect(html).not.toContain('private-token');
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('removed secret field "token"'));
  });

  it('returns a loader Response without rendering the page', async () => {
    const page = definePage({
      access: 'public',
      props: objectSchema({}),
      load: () => Response.redirect('http://localhost/sign-in', 302),
      component: () => h('p', null, 'unreachable'),
    });
    const app = createApp().register(createPages({ pages: { '/pages/private.tsx': { default: page } } }));

    const response = await app.fetch(new Request('http://localhost/private'));

    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toBe('http://localhost/sign-in');
    expect(await response.text()).not.toContain('unreachable');
  });

  it('uses the props title function and passes route params to the loader', async () => {
    const props = objectSchema({ value: { type: 'string' } });
    const page = definePage({
      access: 'public',
      props,
      load: (ctx) => {
        const params = ctx.params;
        return { value: params['id'] ?? params['path'] ?? '' };
      },
      component: (value) => h('p', null, String(value['value'])),
      title: (value) => `Page ${String(value['value'])}`,
    });
    const app = createApp().register(
      createPages({
        pages: {
          '/pages/users/[id].tsx': { default: page },
          '/pages/docs/[...path].tsx': { default: page },
        },
      }),
    );

    const user = await (await app.fetch(new Request('http://localhost/users/42'))).text();
    const docs = await (await app.fetch(new Request('http://localhost/docs/guide/start'))).text();

    expect(user).toContain('<title>Page 42</title>');
    expect(user).toContain('<p>42</p>');
    expect(docs).toContain('<title>Page guide/start</title>');
    expect(docs).toContain('<p>guide/start</p>');
  });

  it('returns a development error when a loader includes a secret field', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const props = classify(objectSchema({ name: { type: 'string' }, token: { type: 'string' } }), { token: 'secret' });
    const page = definePage({
      access: 'public',
      props,
      load: () => ({ name: 'Ada', token: 'private-token' }),
      component: () => h('p', null, 'should not render'),
    });
    const app = createApp({ exposeErrors: true }).register(
      createPages({ pages: { '/pages/profile.tsx': { default: page } }, dev: true }),
    );

    const response = await app.fetch(new Request('http://localhost/profile'));

    expect(response.status).toBe(500);
    const body = await response.text();
    expect(body).toContain('returned the secret field');
    expect(body).toContain('token');
    expect(error).toHaveBeenCalled();
  });

  it('rejects a page module that does not default-export definePage', () => {
    const page = definePage({ access: 'public', component: () => h('p', null) });

    expect(() =>
      createPages({
        pages: { '/pages/index.tsx': { named: page } },
      }),
    ).toThrow('must export default definePage');
  });
});

describe('createPages fails closed', () => {
  it('refuses a props schema with no field list instead of rendering the loader output whole', () => {
    const opaque: StandardSchemaV1<unknown, Props> = {
      '~standard': { version: 1, vendor: 'pages-test', validate: (value) => ({ value: asRecord(value) }) },
    };
    const page = definePage({ access: 'public', props: opaque, load: () => ({ name: 'Ada' }), component: () => null });

    expect(() => createPages({ pages: { '/pages/opaque.tsx': { default: page } } })).toThrow(/no field list/);
  });

  it('refuses a marked page object that has load without props', () => {
    const real = definePage({ access: 'public', component: () => null });
    const forged = { ...real, load: () => ({ secret: 'x' }) };
    Object.defineProperty(forged, Symbol.for('tupik.page'), { value: true });

    expect(() => createPages({ pages: { '/pages/forged.tsx': { default: forged } } })).toThrow(/both `load` and `props`/);
  });

  it('cuts what toJSON returns, so an entity cannot add undeclared fields', async () => {
    const entity = { toJSON: () => ({ name: 'Ada', token: 'LEAK' }) };
    const page = definePage({
      access: 'public',
      props: objectSchema({ profile: { type: 'object', properties: { name: { type: 'string' } } } }),
      load: () => ({ profile: entity }),
      component: (value) => h('p', null, JSON.stringify(value)),
    });
    const app = createApp().register(createPages({ pages: { '/pages/entity.tsx': { default: page } } }));

    const html = await (await app.fetch(new Request('http://localhost/entity'))).text();

    expect(html).toContain('Ada');
    expect(html).not.toContain('LEAK');
  });

  it('prefers an exact root prefix over a /pages/ found earlier in the key', async () => {
    const page = definePage({ access: 'public', component: () => h('h1', null, 'Root') });
    const app = createApp().register(createPages({ pages: { '/app/pages/src/pages/index.tsx': { default: page } }, root: '/app/pages/src/pages/' }));

    expect((await app.fetch(new Request('http://localhost/'))).status).toBe(200);
  });
});
