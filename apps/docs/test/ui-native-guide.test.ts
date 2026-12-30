import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { uiNativeGuides } from '@site-data/content/ui-native';
import { snippets } from '@site-data/content/ui-native/snippets';
import { docs } from '@site-data/docs';
import type { Block, Cell } from '@site-data/guide-blocks';
import type { Localized } from '@site-data/i18n';
import { PRODUCT_SECTIONS } from '@site-data/nav';
import { ogCards } from '@site-data/og';
import { SITE_URL } from '@site-data/site';
import { docMdHref, docsLlmsTxt } from '@site-lib/doc-markdown';
import { pickLang } from '@site-lib/highlight';
import { uiLlmsTxt } from '@site-lib/ui-page-markdown';
import { createSite } from '../src/site.js';
import { staticPaths } from '../src/static/index.js';
import { stripTags } from './strip-tags.js';

const SITE_DIR = resolve(import.meta.dirname, '..');
const REPO_ROOT = resolve(SITE_DIR, '../..');
const PACKAGE_DIR = resolve(REPO_ROOT, 'packages/ui-native');

const PAGES = Object.fromEntries(
  Object.entries(import.meta.glob('../src/pages/{_layout,_404,docs/**/*}.tsx', { eager: true })).map(([file, module]) => [file.replace('../src', ''), module]),
);
const app = createSite(PAGES, {});
const get = (path: string) => app.fetch(new Request(`http://localhost${path}`, { headers: { accept: 'text/html' } }));

const readme = readFileSync(resolve(PACKAGE_DIR, 'README.md'), 'utf8');
const source = readFileSync(resolve(PACKAGE_DIR, 'src/index.ts'), 'utf8');
const reference = readme.slice(readme.indexOf('<!-- props:start'), readme.indexOf('<!-- props:end'));

/** Props of each component, as the generated reference of the package lists them. */
const propsOf = new Map(
  reference
    .split(/^### /m)
    .slice(1)
    .map((part) => [/^\w+/.exec(part)![0], [...part.matchAll(/^\| `(\w+)`/gm)].map((match) => match[1]!)] as const)
    .filter(([, props]) => props.length > 0),
);

const blocksOf = (slug: string): readonly Block[] => uiNativeGuides.find((guide) => guide.slug === slug)!.sections.flatMap((section) => section.blocks);
const tablesOf = (slug: string) => blocksOf(slug).filter((block) => block.kind === 'table');
const codeIn = (html: string) => [...html.matchAll(/<code>(.*?)<\/code>/g)].map((match) => match[1]!);

/** Every bilingual text of a guide, inside lists and tables too. */
function textsOf(blocks: readonly Block[]): readonly Localized[] {
  const localized = (cells: readonly Cell[]) => cells.filter((cell) => typeof cell !== 'string');
  return blocks.flatMap((block) => {
    if (block.kind === 'code') return [];
    if (block.kind === 'list') return block.items;
    if (block.kind === 'table') return [block.label, ...block.head, ...block.rows.flatMap(localized)];
    return [block.text];
  });
}

describe('@tupik/ui-native guide: routes and navigation', () => {
  const slugs = uiNativeGuides.map((guide) => guide.slug);
  const paths = slugs.map((slug) => `/docs/${slug}/`);

  it('has its own docs group, in the order of the guide', () => {
    const entries = docs.filter((doc) => doc.section === 'ui-native').sort((a, b) => a.order - b.order);
    expect(entries.map((doc) => doc.slug)).toEqual(slugs);
    expect(slugs).toHaveLength(9);
  });

  it('is prerendered, with a share image, Markdown twins and a place in the sitemap and in the llms files', () => {
    const sitemap = readFileSync(resolve(SITE_DIR, 'dist/client/sitemap.xml'), 'utf8');
    for (const [index, path] of paths.entries()) {
      const slug = slugs[index]!;
      expect(staticPaths()).toContain(path);
      expect(ogCards.some((card) => card.path === path), path).toBe(true);
      expect(existsSync(resolve(SITE_DIR, `dist/client${path}index.html`)), path).toBe(true);
      expect(sitemap).toContain(`${SITE_URL}${path}`);
      for (const lang of ['en', 'pt-BR'] as const) {
        expect(docsLlmsTxt()).toContain(`${SITE_URL}${docMdHref(slug, lang)}`);
        expect(existsSync(resolve(SITE_DIR, `dist/client${docMdHref(slug, lang)}`)), slug).toBe(true);
      }
    }
    expect(uiLlmsTxt()).toContain(`${SITE_URL}/docs/ui-native.md`);
  });

  it('is in the header menu, in the docs index and in the sidebar of each of its pages', async () => {
    expect(PRODUCT_SECTIONS.find((section) => section.id === 'ui')!.items.map((item) => item.href)).toContain('/docs/ui-native/');
    const index = await (await get('/docs/')).text();
    expect(index).toContain('data-docs-section="ui-native"');
    for (const path of paths) {
      expect(index).toContain(`href="${path}"`);
      const html = await (await get(path)).text();
      expect(html).toContain(`href="${path}" class="is-current" aria-current="page"`);
      for (const other of paths) expect(html, path).toContain(`href="${other}"`);
      // Indexed by the search of the site.
      expect(html).toContain('data-pagefind-body');
    }
  });

  it('answers 404 for a page or a twin that does not exist', async () => {
    for (const path of ['/docs/ui-native/nope/', '/docs/ui-native/nope.md', '/docs/ui-native/nope.pt-BR.md']) expect((await get(path)).status, path).toBe(404);
  });

  it('links only to pages that exist, and to files of the package', () => {
    const built = (path: string) => existsSync(resolve(SITE_DIR, `dist/client${path}${path.endsWith('/') ? 'index.html' : ''}`));
    for (const guide of uiNativeGuides) {
      const strings = guide.sections
        .flatMap((section) => section.blocks)
        .flatMap((block) => [
          ...textsOf([block]).flatMap(({ en, pt }) => [en, pt]),
          ...(block.kind === 'table' ? block.rows.flat().filter((cell) => typeof cell === 'string') : []),
        ]);
      for (const href of strings.flatMap((text) => [...text.matchAll(/href="([^"]+)"/g)].map((match) => match[1]!))) {
        if (href.startsWith('/')) expect(built(href.split('#')[0]!), `${guide.slug}: ${href}`).toBe(true);
        const repo = /\/(?:tree|blob)\/main\/([^#]+)/.exec(href);
        if (repo !== null) expect(existsSync(resolve(REPO_ROOT, repo[1]!)), href).toBe(true);
      }
    }
  });
});

describe('@tupik/ui-native guide: content', () => {
  it('is written in both languages, with the same code in each text', () => {
    for (const guide of uiNativeGuides) {
      const texts = [guide.lead, ...guide.sections.map((section) => section.title), ...textsOf(guide.sections.flatMap((section) => section.blocks))];
      for (const { en, pt } of texts) {
        expect(pt.trim(), en).not.toBe('');
        expect(codeIn(pt).sort(), en).toEqual(codeIn(en).sort());
        expect([...pt.matchAll(/href="([^"]+)"/g)].map((match) => match[1]), en).toEqual([...en.matchAll(/href="([^"]+)"/g)].map((match) => match[1]));
        for (const text of [en, pt]) expect(text).not.toMatch(/[—–]/);
        // A sentence left in English would be equal in both.
        if (stripTags(en).split(' ').length > 5) expect(pt).not.toBe(en);
      }
    }
  });

  it('gives every section of a page its own anchor', () => {
    for (const guide of uiNativeGuides) {
      const titles = guide.sections.map((section) => section.title.en.toLowerCase());
      expect(new Set(titles).size, guide.slug).toBe(titles.length);
    }
  });

  it('presents each component of the package once, with props it has', () => {
    const rows = tablesOf('ui-native/components')
      .filter((block) => block.head.length === 3)
      .flatMap((block) => block.rows);
    const names = rows.map((row) => codeIn(String(row[0]))[0]!);
    // `ThemeProvider` is the theme: the first page has its table.
    expect([...names].sort()).toEqual([...propsOf.keys()].filter((name) => name !== 'ThemeProvider').sort());
    for (const [index, row] of rows.entries()) {
      const name = names[index]!;
      for (const prop of codeIn(String(row[2]))) expect(propsOf.get(name), `${name}.${prop}`).toContain(prop);
    }
    const provider = tablesOf('ui-native').find((block) => block.label.en === 'ThemeProvider props')!;
    expect(provider.rows.map((row) => codeIn(String(row[0]))[0]!).sort()).toEqual(propsOf.get('ThemeProvider')!.filter((prop) => prop !== 'children').sort());
  });

  it('states the counts, the peers and the hooks of the package', () => {
    const count = propsOf.size - 1;
    const icons = /`IconName` has (\d+) names/.exec(reference)![1]!;
    const start = JSON.stringify(blocksOf('ui-native'));
    expect(start).toContain(`${count} React Native components`);
    expect(start).toContain(`${count} componentes React Native`);
    const lead = uiNativeGuides.find((guide) => guide.slug === 'ui-native/icons')!.lead;
    expect(lead.en).toContain(`${icons} icons`);
    expect(lead.pt).toContain(`${icons} ícones`);

    const components = JSON.stringify(blocksOf('ui-native/components'));
    expect(components).toContain(`One of the ${icons} icons`);
    expect(components).toContain(`Um dos ${icons} ícones`);

    const iconsPage = docs.find((doc) => doc.slug === 'ui-native/icons')!;
    expect(iconsPage.description.en).toContain(`Draw the ${icons} Tupik UI icons`);
    expect(iconsPage.description.pt).toContain(`Desenhe os ${icons} ícones do Tupik UI`);

    const manifest = JSON.parse(readFileSync(resolve(PACKAGE_DIR, 'package.json'), 'utf8')) as { peerDependencies: Record<string, string> };
    const requirements = tablesOf('ui-native').find((block) => block.label.en.startsWith('Requirements'))!;
    expect(Object.fromEntries(requirements.rows.map((row) => [codeIn(String(row[0]))[0]!, codeIn(String(row[1]))[0]!.replace('&gt;', '>')]))).toEqual(manifest.peerDependencies);

    const hooks = tablesOf('ui-native/components').find((block) => block.label.en.startsWith('Hooks'))!;
    for (const row of hooks.rows) expect(source).toMatch(new RegExp(`export \\{[^}]*\\b${/\w+/.exec(codeIn(String(row[0]))[0]!)![0]}\\b`));
  });

  it('names colours, tokens and brands that exist, with their values', () => {
    const tokens = readFileSync(resolve(PACKAGE_DIR, 'src/generated/tokens.ts'), 'utf8');
    const light = /light: \{([^}]*)\}/.exec(tokens)![1]!;
    const pairs = tablesOf('ui-native/theme').find((block) => block.label.en.startsWith('Colour pairs'))!;
    for (const name of pairs.rows.flatMap((row) => [...codeIn(String(row[0])), ...codeIn(String(row[1]))])) expect(light, name).toMatch(new RegExp(`\\b${name}:`));

    const values = JSON.stringify(tablesOf('ui-native/theme'));
    for (const [, group, key, value] of values.matchAll(/<code>(space|radius|motion)[.[](\w+)\]?<\/code> = (\d+)/g)) {
      const block = new RegExp(`export const ${group} = \\{([\\s\\S]*?)\\n\\}`).exec(tokens)![1]!;
      expect(block, `${group}.${key}`).toMatch(new RegExp(`'?${key}'?: ${value}\\b`));
    }
    const brands = [...tokens.slice(tokens.indexOf('brandColors')).matchAll(/^ {2}(\w+): \{\n {4}light/gm)].map((match) => match[1]!);
    expect(brands).toHaveLength(6);
    for (const brand of brands) expect(JSON.stringify(blocksOf('ui-native/theme'))).toContain(`<code>${brand}</code>`);
  });

  it('keeps the limits the package declares: nothing was tried on a device', () => {
    // When this line leaves the README, the page has to change too.
    expect(readme).toContain('**Not yet tried on a device**');
    const page = JSON.stringify(blocksOf('ui-native/accessibility'));
    for (const text of ['VoiceOver and TalkBack.', 'does not close by dragging', 'below an open', 'version 9 or later', '348 dp']) expect(page).toContain(text);
  });
});

describe('@tupik/ui-native guide: code', () => {
  it('shows every sample file in the pages', () => {
    const shown = uiNativeGuides.flatMap((guide) => blocksOf(guide.slug)).flatMap((block) => (block.kind === 'code' ? [block.label] : []));
    for (const name of Object.keys(snippets)) expect(shown, name).toContain(name);
  });

  it('compiles against the types of the package, in strict TypeScript', () => {
    // The files exist only in memory, inside packages/ui-native: React, React Native and the SVG library resolve from there.
    const folder = resolve(PACKAGE_DIR, '__guide__');
    const files = new Map<string, string>(Object.entries(snippets).map(([name, code]) => [resolve(folder, name), pickLang(code, 'en')]));
    // The two libraries of the app the monorepo does not install.
    files.set(
      resolve(folder, 'app-libraries.d.ts'),
      `declare module 'react-native-safe-area-context' {
        export function SafeAreaProvider(props: { children: import('react').ReactNode }): import('react').ReactNode;
        export function useSafeAreaInsets(): { top: number; right: number; bottom: number; left: number };
      }
      declare module 'expo-router' {
        interface Options {
          headerStyle?: { backgroundColor?: string };
          headerTintColor?: string;
          contentStyle?: import('react-native').ViewStyle;
        }
        export function Stack(props: { screenOptions?: Options }): import('react').ReactNode;
      }`,
    );
    const options: ts.CompilerOptions = {
      strict: true,
      noUncheckedIndexedAccess: true,
      exactOptionalPropertyTypes: true,
      noUnusedLocals: true,
      noEmit: true,
      skipLibCheck: true,
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ESNext,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
      jsx: ts.JsxEmit.ReactJSX,
      types: [],
      paths: {
        react: [resolve(PACKAGE_DIR, 'node_modules/@types/react/index.d.ts')],
        '@tupik/ui-native': [resolve(PACKAGE_DIR, 'src/index.ts')],
        '@tupik/ui-native/icons': [resolve(PACKAGE_DIR, 'src/icons.tsx')],
        '@tupik/ui-native/tokens': [resolve(PACKAGE_DIR, 'src/tokens.ts')],
        '@tupik/core': [resolve(REPO_ROOT, 'packages/core/src/index.ts')],
        '@tupik/schema/builders': [resolve(REPO_ROOT, 'packages/schema/src/builders.ts')],
      },
    };
    const host = ts.createCompilerHost(options);
    const { fileExists, readFile, getSourceFile, directoryExists } = host;
    host.fileExists = (file) => files.has(file) || fileExists(file);
    host.readFile = (file) => files.get(file) ?? readFile(file);
    host.directoryExists = (path) => [...files.keys()].some((file) => dirname(file) === path) || (directoryExists?.(path) ?? true);
    host.getSourceFile = (file, languageVersion, ...rest) => {
      const text = files.get(file);
      return text === undefined ? getSourceFile(file, languageVersion, ...rest) : ts.createSourceFile(file, text, languageVersion, true);
    };
    const program = ts.createProgram([...files.keys()], options, host);
    const problems = [...files.keys()].flatMap((file) =>
      ts.getPreEmitDiagnostics(program, program.getSourceFile(file)).map(
        (problem) => `${file.slice(folder.length + 1)}: ${ts.flattenDiagnosticMessageText(problem.messageText, '\n')}`,
      ),
    );
    expect(problems).toEqual([]);
  }, 60_000);
});
