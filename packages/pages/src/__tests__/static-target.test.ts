import { access, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createApp } from '@tupik/core';
import { h } from 'preact';
import type { UserConfig } from 'vite';
import { afterEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { createPages, definePage } from '../index.js';
import type { Page } from '../index.js';
import { clearPrerender } from '../prerender-registry.js';
import { tupikPages } from '../vite.js';
import { buildSite, failedOut } from './build-fixture.js';
import type { BuiltSite, FixtureApp } from './build-fixture.js';

const home = definePage({ access: 'public', prerender: true, component: () => h('main', null, 'home') });
const post = definePage({ access: 'public', prerender: () => [{ slug: 'a' }, { slug: 'b' }], component: () => h('article', null, 'post') });
const lost = definePage({ access: 'public', component: () => h('p', null, 'lost') });
const account = definePage({ access: 'authenticated', component: () => h('p', null, 'account') });
const search = definePage({ access: 'public', prerender: false, component: () => h('p', null, 'search') });
const contact = definePage({
  access: 'public',
  prerender: true,
  component: () => h('form', { method: 'post' }),
  action: { input: z.object({ message: z.string() }), handle: () => undefined },
});

function app(pages: Readonly<Record<string, Page>>): () => FixtureApp {
  return () => {
    const module = createPages({ pages, redirects: { '/old': '/' } });
    return createApp({ authenticate: () => null }).register(module).notFound(module.notFound);
  };
}

const exists = (path: string): Promise<boolean> =>
  access(path).then(
    () => true,
    () => false,
  );

let built: BuiltSite | undefined;
afterEach(async () => {
  await built?.remove();
  built = undefined;
  clearPrerender();
});

describe("target: 'static'", () => {
  it('writes the whole site to the client folder and leaves no server bundle', async () => {
    built = await buildSite({ target: 'static' }, { app: app({ '/pages/index.tsx': home, '/pages/blog/[slug].tsx': post, '/pages/_404.tsx': lost }) });

    const client = join(built.out, 'client');
    expect(await readFile(join(client, 'index.html'), 'utf8')).toContain('<main>home</main>');
    expect(await readFile(join(client, 'blog', 'a', 'index.html'), 'utf8')).toContain('<article>post</article>');
    expect(await readFile(join(client, '404.html'), 'utf8')).toContain('lost');
    expect(await readFile(join(client, '_redirects'), 'utf8')).toBe('/old / 308\n');
    expect(await exists(join(built.out, 'server'))).toBe(false);
    expect(await exists(join(built.out, 'tupik-pages.json'))).toBe(true);
    expect(built.logs).toContain(`tupik-pages: static site in ${client}; the server bundle was removed`);
  });

  it('fails naming every page without prerender, before anything is written', async () => {
    const failed = await buildSite(
      { target: 'static' },
      { app: app({ '/pages/index.tsx': home, '/pages/account.tsx': account, '/pages/search.tsx': search, '/pages/_404.tsx': lost }) },
    ).catch((error: unknown) => error);

    expect(failed).toBeInstanceOf(Error);
    built = { ...failedOut(failed), logs: [] };
    expect((failed as Error).message).toBe(
      'tupik-pages: `target: "static"` builds a site with no server\n' +
        'these pages do not declare `prerender`, so they would be rendered per request:\n' +
        '  /account (/pages/account.tsx)\n' +
        '  /search (/pages/search.tsx)\n' +
        'prerender them (and move the forms to an API), or build with `target: "node"` or `"workers"`',
    );
    expect(await exists(join(built.out, 'client', 'index.html'))).toBe(false);
    // The bundle of a failed build stays, to be inspected.
    expect(await exists(join(built.out, 'server', 'server.mjs'))).toBe(true);
  });

  it('fails for a prerendered page that takes a form post', async () => {
    const failed = await buildSite({ target: 'static' }, { app: app({ '/pages/index.tsx': home, '/pages/contact.tsx': contact }) }).catch(
      (error: unknown) => error,
    );

    built = { ...failedOut(failed), logs: [] };
    expect((failed as Error).message).toContain('these pages take a form post (`action`), which needs a server:\n  /contact (/pages/contact.tsx)');
    expect((failed as Error).message).not.toContain('do not declare `prerender`');
  });

  it('keeps the server bundle when a later check fails the build', async () => {
    const failed = await buildSite({ target: 'static', budgets: { html: 1 } }, { app: app({ '/pages/index.tsx': home }) }).catch((error: unknown) => error);

    built = { ...failedOut(failed), logs: [] };
    expect((failed as Error).message).toContain('over the budget');
    expect(await exists(join(built.out, 'server', 'server.mjs'))).toBe(true);
  });

  it('always prerenders, bundles the server for Node and refuses an unknown target', () => {
    expect(() => tupikPages({ target: 'static', prerender: false })).toThrow('tupik-pages: `target: "static"` is the prerendered site, so `prerender` cannot be false');
    expect(() => tupikPages({ target: 'deno' as never })).toThrow('tupik-pages: `target` must be one of node, workers, static');
    const [plugin] = tupikPages({ target: 'static' });
    const config = (plugin?.config as (config: object, env: object) => UserConfig)({}, { command: 'build', mode: 'production' });
    // The bundle runs once, in Node, to render the pages: nothing is bundled for a worker.
    expect(config.environments?.['ssr']?.resolve).toBeUndefined();
  });

  it('other targets keep the server bundle and allow dynamic pages', async () => {
    built = await buildSite({}, { app: app({ '/pages/index.tsx': home, '/pages/account.tsx': account }) });

    expect(await exists(join(built.out, 'server', 'server.mjs'))).toBe(true);
    expect(await exists(join(built.out, 'client', 'index.html'))).toBe(true);
  });
});
