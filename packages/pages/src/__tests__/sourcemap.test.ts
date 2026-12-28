import { mkdir, mkdtemp, readdir, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createBuilder } from 'vite';
import type { InlineConfig, Manifest, UserConfig } from 'vite';
import { afterEach, describe, expect, it } from 'vitest';
import { clearPrerender } from '../prerender-registry.js';
import { tupikPages } from '../vite.js';
import type { AuditManifest, TupikPagesOptions } from '../vite.js';

const PACKAGE = fileURLToPath(new URL('../..', import.meta.url));

/** A site whose island is a Router with a lazy route. */
const FILES: Readonly<Record<string, string>> = {
  'package.json': '{ "type": "module" }',
  'src/client.ts': `import { hydrateIslands } from '@tupik/pages/client';
hydrateIslands(import.meta.glob('./islands/**/*.tsx'));`,
  'src/server.ts': `import { createApp } from '@tupik/core';
import { createPages } from '@tupik/pages';
import assets from 'virtual:tupik-pages/assets';
export default createApp().register(createPages({ assets, pages: import.meta.glob('./pages/**/*.tsx', { eager: true }) }));`,
  'src/pages/index.tsx': `import { definePage } from '@tupik/pages';
import App from '../islands/App.js';
export default definePage({ access: 'public', prerender: true, title: 'App', component: () => <App /> });`,
  'src/islands/App.tsx': `import { island } from '@tupik/pages';
import { Router } from '@tupik/pages/router';
const routes = [
  { pattern: '/', component: () => <h1>Home</h1> },
  { pattern: '/report', lazy: () => import('../screens/Report.js') },
];
export default island('App', () => <Router routes={routes} />, { hydrate: 'only' });`,
  'src/screens/Report.tsx': `// a comment only the source has
export default function Report() { return <h1>The lazy report</h1>; }`,
};

let root: string | undefined;
afterEach(async () => {
  if (root !== undefined) await rm(root, { recursive: true, force: true });
  root = undefined;
  clearPrerender();
});

interface Built {
  readonly client: string;
  readonly out: string;
  /** The script files of the client build. */
  readonly scripts: readonly string[];
  readonly maps: readonly string[];
}

/** A real build, client and server, with the entries of this package read from its sources. */
async function build(options: TupikPagesOptions, config: InlineConfig = {}): Promise<Built> {
  root = await mkdtemp(join(tmpdir(), 'tupik-pages-maps-'));
  for (const [file, body] of Object.entries(FILES)) {
    await mkdir(dirname(join(root, file)), { recursive: true });
    await writeFile(join(root, file), body);
  }
  await symlink(join(PACKAGE, 'node_modules'), join(root, 'node_modules'), 'junction');
  const entry = (name: string): string => join(PACKAGE, 'src', `${name}.ts`);
  const builder = await createBuilder({
    ...config,
    root,
    configFile: false,
    logLevel: 'silent',
    // What the bundle registers for the prerender reaches the plugin of this process through `globalThis`.
    resolve: {
      alias: [
        { find: /^@tupik\/pages$/, replacement: entry('index') },
        { find: /^@tupik\/pages\/(client|router)$/, replacement: join(PACKAGE, 'src', '$1.ts') },
      ],
    },
    plugins: [tupikPages(options)],
  });
  await builder.buildApp();
  const out = join(root, 'dist');
  const client = join(out, 'client');
  const files = (await readdir(client, { recursive: true })).map((file) => join(client, file));
  return { client, out, scripts: files.filter((file) => file.endsWith('.js')), maps: files.filter((file) => file.endsWith('.map')) };
}

const comment = /\/\/# sourceMappingURL=/;

describe('sourcemap', () => {
  it('writes no map by default', async () => {
    const { scripts, maps } = await build({});
    expect(scripts.length).toBeGreaterThan(1);
    expect(maps).toEqual([]);
    for (const file of scripts) expect(await readFile(file, 'utf8')).not.toMatch(comment);
  });

  it.each([true, 'hidden'] as const)('%s writes a map with the sources next to every script, the lazy ones too', async (sourcemap) => {
    const { client, out, scripts, maps } = await build({ sourcemap });
    expect([...maps].sort()).toEqual(scripts.map((file) => `${file}.map`).sort());
    for (const file of scripts) expect(comment.test(await readFile(file, 'utf8')), file).toBe(sourcemap === true);

    const manifest = JSON.parse(await readFile(join(client, '.vite', 'manifest.json'), 'utf8')) as Manifest;
    const report = manifest['src/screens/Report.tsx'];
    expect(report?.isDynamicEntry).toBe(true);
    const map = JSON.parse(await readFile(join(client, `${report!.file}.map`), 'utf8')) as { sources: string[]; sourcesContent: string[] };
    expect(map.sources.some((source) => source.endsWith('src/screens/Report.tsx'))).toBe(true);
    expect(map.sourcesContent.join('\n')).toContain('a comment only the source has');
    // The server bundle is not published, and stays as it was.
    expect((await readdir(join(out, 'server'), { recursive: true })).filter((file) => file.endsWith('.map'))).toEqual([]);
  });

  it('leaves build.sourcemap of the Vite config alone when it is not given', async () => {
    const { scripts, maps } = await build({}, { build: { sourcemap: 'hidden' } });
    expect(maps).toHaveLength(scripts.length);
  });

  it('is decided by the option when both are given', async () => {
    const { maps } = await build({ sourcemap: false }, { build: { sourcemap: true } });
    expect(maps).toEqual([]);
  });

  it('refuses any other value', () => {
    for (const sourcemap of ['inline', 1, null]) {
      expect(() => tupikPages({ sourcemap: sourcemap as never })).toThrow("tupik-pages: `sourcemap` must be true, false or 'hidden'");
    }
  });

  it('adds nothing to the config without the option', () => {
    const [plugin] = tupikPages();
    const config = (plugin!.config as (config: UserConfig, env: unknown) => UserConfig)({}, { command: 'build', mode: 'production' });
    expect(config.environments?.['client']?.build).not.toHaveProperty('sourcemap');
  });
});

describe('a lazy route in a real build', () => {
  it('is a chunk of its own, reported apart from the scripts of the page', async () => {
    const { client, out } = await build({});
    const manifest = JSON.parse(await readFile(join(client, '.vite', 'manifest.json'), 'utf8')) as Manifest;
    expect(manifest['src/islands/App.tsx']?.dynamicImports).toContain('src/screens/Report.tsx');
    expect(await readFile(join(client, manifest['src/screens/Report.tsx']!.file), 'utf8')).toContain('The lazy report');
    expect(await readFile(join(client, manifest['src/islands/App.tsx']!.file), 'utf8')).not.toContain('The lazy report');
    const { routes } = JSON.parse(await readFile(join(out, 'tupik-pages.json'), 'utf8')) as AuditManifest;
    expect(routes[0]?.bytes?.js).toBeGreaterThan(1000);
    expect(routes[0]?.bytes?.jsOnDemand).toBeGreaterThan(0);
  });
});
