import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { classify, createApp } from '@tupik/core';
import { h } from 'preact';
import { afterEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { auditManifest, classifiedIslandProps } from '../audit.js';
import { createPages, definePage, island } from '../index.js';
import { auditMode, clearPrerender, collectAuditRoutes, setAuditMode } from '../prerender-registry.js';
import { buildSite, failedOut } from './build-fixture.js';
import type { BuiltSite, FixtureApp } from './build-fixture.js';

const Avatar = island('Avatar', ({ label }: { label: string }) => h('b', null, label));
const Counter = island('Counter', ({ count }: { count: number }) => h('i', null, count));

const User = classify(
  z.object({ id: z.number(), name: z.string(), email: z.email(), age: z.number(), passwordHash: z.string(), notes: z.array(z.object({ text: z.string() })) }),
  { email: 'pii', age: 'health', passwordHash: 'secret', 'notes.text': 'health' },
);
const ana = { id: 7, name: 'Ana', email: 'ana@example.com', age: 42, passwordHash: 'x', notes: [{ text: 'allergy' }] };

/** A site with a static home, a prerendered profile, a prerendered list and a dynamic account page with a form. */
function site(profile: (props: z.infer<typeof User>) => ReturnType<typeof h>): () => FixtureApp {
  return () => {
    const pages = createPages({
      pages: {
        '/pages/index.tsx': definePage({ access: 'public', prerender: true, component: () => h('main', null, h(Counter, { count: 42 })) }),
        '/pages/profile.tsx': definePage({ access: 'public', prerender: true, props: User, load: () => ana, component: profile }),
        '/pages/blog/[slug].tsx': definePage({
          access: 'public',
          prerender: () => [{ slug: 'a' }, { slug: 'b' }],
          component: () => h('article', null, 'post'),
        }),
        '/pages/account.tsx': definePage({
          access: 'authenticated',
          props: User,
          load: () => ana,
          component: ({ name }) => h('p', null, name),
          action: { input: classify(z.object({ email: z.email(), password: z.string() }), { password: 'secret', email: 'pii' }), handle: () => undefined },
        }),
        '/pages/settings.tsx': definePage({
          access: { check: () => true },
          component: () => h('p', null, 'settings'),
          actions: {
            rename: { input: z.object({ name: z.string() }), handle: () => undefined },
            remove: { input: z.object({}), handle: () => undefined },
          },
        }),
      },
    });
    return createApp({ authenticate: () => null }).register(pages).notFound(pages.notFound);
  };
}

const safeProfile = ({ name }: z.infer<typeof User>) => h('main', null, h(Avatar, { label: name }));
const leakyProfile = ({ name, email, age, notes }: z.infer<typeof User>) =>
  h('main', null, h(Avatar, { label: name }), h(Avatar, { label: email }), h(Counter, { count: age }), h(Counter, { ...{ age, notes } } as never));

let built: BuiltSite | undefined;
afterEach(async () => {
  await built?.remove();
  built = undefined;
  clearPrerender();
});

const manifestOf = async (out: string): Promise<unknown> => JSON.parse(await readFile(join(out, 'tupik-pages.json'), 'utf8'));

describe('audit manifest', () => {
  it('writes every page route with its access, classes, forms and rendered islands', async () => {
    built = await buildSite({}, { app: site(safeProfile) });

    expect(await manifestOf(built.out)).toMatchInlineSnapshot(`
      {
        "routes": [
          {
            "access": "public",
            "bytes": {
              "css": 0,
              "html": 323,
              "js": 0,
            },
            "classes": {},
            "file": "/pages/index.tsx",
            "forms": [],
            "islands": [
              {
                "classified": [],
                "name": "Counter",
              },
            ],
            "methods": [
              "GET",
            ],
            "mode": "static",
            "path": "/",
            "prerendered": 1,
          },
          {
            "access": "authenticated",
            "classes": {
              "health": [
                "age",
                "notes.text",
              ],
              "pii": [
                "email",
              ],
              "secret": [
                "passwordHash",
              ],
            },
            "file": "/pages/account.tsx",
            "forms": [
              {
                "access": "authenticated",
                "action": null,
                "classes": {
                  "pii": [
                    "email",
                  ],
                  "secret": [
                    "password",
                  ],
                },
                "method": "POST",
              },
            ],
            "methods": [
              "GET",
              "POST",
            ],
            "mode": "dynamic",
            "path": "/account",
            "prerendered": 0,
          },
          {
            "access": "public",
            "bytes": {
              "css": 0,
              "html": 237,
              "js": 0,
            },
            "classes": {},
            "file": "/pages/blog/[slug].tsx",
            "forms": [],
            "islands": [],
            "methods": [
              "GET",
            ],
            "mode": "static",
            "path": "/blog/:slug",
            "prerendered": 2,
          },
          {
            "access": "public",
            "bytes": {
              "css": 0,
              "html": 336,
              "js": 0,
            },
            "classes": {
              "health": [
                "age",
                "notes.text",
              ],
              "pii": [
                "email",
              ],
              "secret": [
                "passwordHash",
              ],
            },
            "file": "/pages/profile.tsx",
            "forms": [],
            "islands": [
              {
                "classified": [],
                "name": "Avatar",
              },
            ],
            "methods": [
              "GET",
            ],
            "mode": "static",
            "path": "/profile",
            "prerendered": 1,
          },
          {
            "access": "auth: required · custom check",
            "classes": {},
            "file": "/pages/settings.tsx",
            "forms": [
              {
                "access": "auth: required · custom check",
                "action": "rename",
                "classes": {},
                "method": "POST",
              },
              {
                "access": "auth: required · custom check",
                "action": "remove",
                "classes": {},
                "method": "POST",
              },
            ],
            "methods": [
              "GET",
              "POST",
            ],
            "mode": "dynamic",
            "path": "/settings",
            "prerendered": 0,
          },
        ],
        "version": 1,
      }
    `);
    expect(await readFile(join(built.out, 'tupik-pages.json'), 'utf8')).toMatch(/\n$/);
  });

  it('records a classified field passed to an island, and does not fail without the option', async () => {
    built = await buildSite({}, { app: site(leakyProfile) });

    const manifest = (await manifestOf(built.out)) as { routes: { path: string; islands?: unknown }[] };
    expect(manifest.routes.find((route) => route.path === '/profile')?.islands).toEqual([
      { name: 'Avatar', classified: [{ prop: 'label', field: 'email', class: 'pii' }] },
      {
        name: 'Counter',
        classified: [
          { prop: 'age', field: 'age', class: 'health' },
          { prop: 'notes.0.text', field: 'notes.text', class: 'health' },
        ],
      },
    ]);
    // The home page passes the number 42 to an island too; it has no classified field, so nothing is reported.
    expect(manifest.routes.find((route) => route.path === '/')?.islands).toEqual([{ name: 'Counter', classified: [] }]);
  });

  it('fails the build with the option, naming the page, the island, the field and the prop', async () => {
    const failed = await buildSite({ audit: { failOnClassifiedIslandProps: true } }, { app: site(leakyProfile) }).catch((error: unknown) => error);

    expect(failed).toBeInstanceOf(Error);
    built = { ...failedOut(failed), logs: [] };
    const { out } = built;
    const message = (failed as Error).message;
    expect(message).toContain('tupik-pages: island props are public JSON in the HTML, and a classified field reaches one');
    expect(message).toContain('/profile (/pages/profile.tsx): island "Avatar" receives the pii field "email" as prop "label"');
    expect(message).toContain('/profile (/pages/profile.tsx): island "Counter" receives the health field "age" as prop "age"');
    expect(message).toContain('island "Counter" receives the health field "notes.text" as prop "notes.0.text"');
    // The manifest is written before the build fails, so the findings can be read.
    expect(((await manifestOf(out)) as { routes: unknown[] }).routes).toHaveLength(5);
    expect(auditMode()).toBe('off');
  });

  it('passes with the option when no classified field reaches an island', async () => {
    built = await buildSite({ audit: { failOnClassifiedIslandProps: true } }, { app: site(safeProfile) });

    expect(built.logs).toContain('tupik-pages: prerendered 4 pages');
  });

  it('adds the mode, the cache a public page sends and the bytes of the rendered pages', async () => {
    const Clock = island('Clock', () => h('time', null, 'now'));
    built = await buildSite(
      {},
      {
        client: { 'assets/app.js': 'x'.repeat(120), 'assets/app.css': 'y'.repeat(30), 'assets/Clock.js': 'z'.repeat(50) },
        manifest: {
          'src/client.ts': { file: 'assets/app.js', src: 'src/client.ts', isEntry: true, css: ['assets/app.css'], dynamicImports: ['src/islands/Clock.tsx'] },
          'src/islands/Clock.tsx': { file: 'assets/Clock.js', src: 'src/islands/Clock.tsx', isDynamicEntry: true },
        },
        app: () => {
          const pages = createPages({
            assets: { scripts: ['/assets/app.js'], styles: ['/assets/app.css'] },
            pages: {
              '/pages/index.tsx': definePage({ access: 'public', prerender: true, cache: { maxAge: 300 }, component: () => h('main', null, h(Clock, {})) }),
              '/pages/blog/[slug].tsx': definePage({
                access: 'public',
                prerender: () => [{ slug: 'a' }, { slug: 'longer' }],
                cache: { maxAge: 60, staleWhileRevalidate: 600 },
                props: z.object({ slug: z.string() }),
                load: (ctx) => ({ slug: ctx.params.slug ?? '' }),
                component: ({ slug }) => h('article', null, slug),
              }),
              '/pages/live.tsx': definePage({ access: 'public', cache: { maxAge: 5 }, component: () => h('p', null, 'live') }),
              // Not public: the page never sends its `cache`, so the manifest does not list it.
              '/pages/me.tsx': definePage({ access: 'authenticated', cache: { maxAge: 60 }, component: () => h('p', null, 'me') }),
            },
          });
          return createApp({ authenticate: () => null }).register(pages).notFound(pages.notFound);
        },
      },
    );

    const manifest = (await manifestOf(built.out)) as { version: number; routes: Record<string, unknown>[] };
    expect(manifest.version).toBe(1);
    const htmlOf = async (file: string): Promise<number> => Buffer.byteLength(await readFile(join(built!.out, 'client', file)));
    const longest = Math.max(await htmlOf('blog/a/index.html'), await htmlOf('blog/longer/index.html'));
    expect(manifest.routes.map(({ path, mode, cache, bytes, prerendered }) => ({ path, mode, cache, bytes, prerendered }))).toEqual([
      { path: '/', mode: 'static', cache: { maxAge: 300 }, bytes: { html: await htmlOf('index.html'), css: 30, js: 170 }, prerendered: 1 },
      // No island on these pages: the client entry is not loaded, so no script and no stylesheet of a script.
      { path: '/blog/:slug', mode: 'static', cache: { maxAge: 60, staleWhileRevalidate: 600 }, bytes: { html: longest, css: 30, js: 0 }, prerendered: 2 },
      { path: '/live', mode: 'dynamic', cache: { maxAge: 5 }, bytes: undefined, prerendered: 0 },
      { path: '/me', mode: 'dynamic', cache: undefined, bytes: undefined, prerendered: 0 },
    ]);
    // A route the build did not render carries no field it could only guess.
    const live = manifest.routes.find((route) => route['path'] === '/live') ?? {};
    expect('bytes' in live || 'islands' in live).toBe(false);
  });

  it('writes an empty manifest for a server entry without pages', async () => {
    built = await buildSite({}, { app: () => ({ fetch: () => new Response('x') }) });

    expect(await manifestOf(built.out)).toEqual({ version: 1, routes: [] });
  });
});

describe('audit of a render', () => {
  const page = definePage({ access: 'public', props: User, load: () => ana, component: leakyProfile });
  const request = (): Request => new Request('http://localhost/profile', { headers: { accept: 'text/html' } });

  it('refuses the render in fail mode (the dev server) and costs nothing when off', async () => {
    setAuditMode('fail');
    const app = createApp().register(createPages({ pages: { '/pages/profile.tsx': page } }));
    const errors: unknown[] = [];
    const error = console.error;
    console.error = (...args: unknown[]) => void errors.push(...args);
    try {
      expect((await app.fetch(request())).status).toBe(500);
    } finally {
      console.error = error;
    }
    expect(errors[0]).toBe('[tupik] %s %s failed: %s');
    expect(errors.slice(1, 3)).toEqual(['GET', '/profile']);
    expect(String(errors[3])).toContain('island "Avatar" receives the pii field "email" as prop "label"');

    setAuditMode('off');
    expect((await app.fetch(request())).status).toBe(200);
  });

  it('keeps the routes of createPages only while a build records', () => {
    createPages({ pages: { '/pages/profile.tsx': page } });
    expect(collectAuditRoutes()).toEqual([]);

    setAuditMode('record');
    createPages({ pages: { '/pages/profile.tsx': page } });
    expect(collectAuditRoutes().map((route) => route.path)).toEqual(['/profile']);
  });
});

describe('classifiedIslandProps', () => {
  const props = { email: 'ana@example.com', age: 42, active: true, empty: '', tags: { a: { token: 't-1' } }, address: { city: 'Recife', zip: '50000' } };
  const classes = { pii: ['email', 'empty', 'address', 'tags.*.token', 'missing.field'], health: ['age', 'active'] } as const;
  const found = (islandProps: object) => classifiedIslandProps(props, classes, [{ name: 'X', props: islandProps }])[0]?.classified;

  it('follows a string by its value, under any prop name and depth', () => {
    expect(found({ contact: { value: 'ana@example.com' } })).toEqual([{ prop: 'contact.value', field: 'email', class: 'pii' }]);
    expect(found({ list: ['Recife'] })).toEqual([{ prop: 'list.0', field: 'address', class: 'pii' }]);
    expect(found({ token: 't-1' })).toEqual([{ prop: 'token', field: 'tags.*.token', class: 'pii' }]);
  });

  it('follows a number or a boolean only under the name of its field, and never an empty string', () => {
    expect(found({ count: 42, enabled: true, label: '' })).toEqual([]);
    expect(found({ age: 42, active: true, empty: '' })).toEqual([
      { prop: 'age', field: 'age', class: 'health' },
      { prop: 'active', field: 'active', class: 'health' },
    ]);
  });

  it('reports nothing for other values, with no classes, or with no islands', () => {
    expect(found({ email: 'other@example.com', nothing: null, nested: { deep: [1, 2] } })).toEqual([]);
    expect(classifiedIslandProps(props, {}, [{ name: 'X', props: { email: 'ana@example.com' } }])).toEqual([{ name: 'X', classified: [] }]);
    expect(classifiedIslandProps(props, classes, [])).toEqual([]);
    expect(classifiedIslandProps(null, classes, [{ name: 'X', props: {} }])).toEqual([{ name: 'X', classified: [] }]);
  });

  it('stops at a value nested too deep to be props', () => {
    let deep: object = { email: 'ana@example.com' };
    for (let level = 0; level < 40; level++) deep = { next: deep };
    expect(found(deep)).toEqual([]);
  });
});

describe('auditManifest', () => {
  it('merges the islands of every page of a route, each classified prop once', () => {
    const route = { path: '/u/:id', file: '/pages/u/[id].tsx', access: 'public', methods: ['GET'], prerender: true, classes: {}, forms: [] };
    const leak = { prop: 'label', field: 'email', class: 'pii' } as const;
    const manifest = auditManifest(
      [route, { ...route, path: '/a', file: '/pages/a.tsx', locale: 'en' }],
      [
        { file: route.file, pattern: route.path, path: '/u/1', islands: [{ name: 'B', classified: [leak] }] },
        { file: route.file, pattern: route.path, path: '/u/2', islands: [{ name: 'B', classified: [leak] }, { name: 'A', classified: [] }] },
        { file: '_404.tsx', pattern: undefined, path: '/__tupik_404__', islands: [] },
      ],
    );

    expect(manifest.routes).toEqual([
      { path: '/a', file: '/pages/a.tsx', access: 'public', methods: ['GET'], classes: {}, forms: [], locale: 'en', mode: 'static', prerendered: 0 },
      {
        path: '/u/:id',
        file: route.file,
        access: 'public',
        methods: ['GET'],
        classes: {},
        forms: [],
        mode: 'static',
        prerendered: 2,
        islands: [
          { name: 'A', classified: [] },
          { name: 'B', classified: [leak] },
        ],
      },
    ]);
  });

  it('says how a route is served, and gives bytes only to a route whose pages were measured', () => {
    const base = { access: 'public', methods: ['GET'], classes: {}, forms: [] };
    const manifest = auditManifest(
      [
        { ...base, path: '/u/:id', file: '/pages/u/[id].tsx', prerender: true, cache: { maxAge: 60, staleWhileRevalidate: 600 } },
        { ...base, path: '/live', file: '/pages/live.tsx', prerender: false },
        { ...base, path: '/unlisted', file: '/pages/unlisted.tsx', prerender: true },
      ],
      [
        { file: '/pages/u/[id].tsx', pattern: '/u/:id', path: '/u/1', islands: [] },
        { file: '/pages/u/[id].tsx', pattern: '/u/:id', path: '/u/2', islands: [] },
        // Rendered, but not an HTML file the build measured.
        { file: '/pages/unlisted.tsx', pattern: '/unlisted', path: '/unlisted', islands: [] },
      ],
      [
        { path: '/u/1', html: 900, css: 40, js: 0 },
        { path: '/u/2', html: 700, css: 40, js: 310 },
        // A measured file that is no page route (a `staticPaths` document) belongs to no route.
        { path: '/extra', html: 5000, css: 0, js: 0 },
      ],
    );

    expect(manifest.version).toBe(1);
    expect(manifest.routes.map(({ path, mode, cache, bytes }) => ({ path, mode, cache, bytes }))).toEqual([
      { path: '/live', mode: 'dynamic', cache: undefined, bytes: undefined },
      // The largest page of each kind, as in the table the build prints.
      { path: '/u/:id', mode: 'static', cache: { maxAge: 60, staleWhileRevalidate: 600 }, bytes: { html: 900, css: 40, js: 310 } },
      { path: '/unlisted', mode: 'static', cache: undefined, bytes: undefined },
    ]);
    // What is not known is left out, not written as null or zero.
    const live = manifest.routes[0] ?? {};
    expect(Object.keys(live).sort()).toEqual(['access', 'classes', 'file', 'forms', 'methods', 'mode', 'path', 'prerendered']);
  });
});
