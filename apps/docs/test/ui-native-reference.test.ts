import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { uiNativeGuides } from '@site-data/content/ui-native';
import { onlyCode, uiNativeReference, type ReferenceProp, type RuleBlock } from '@site-data/content/ui-native/reference-data';
import { referencePt } from '@site-data/content/ui-native/reference-pt';
import { AGENTS_PATH, CHANGELOG_URL, DEMO_URL, REFERENCE_PATH, componentHref, componentId } from '@site-data/content/ui-native/shared';
import { docs } from '@site-data/docs';
import { packageLandings } from '@site-data/package-pages';
import { docMdHref } from '@site-lib/doc-markdown';
import { decodeEntities, findElement, htmlToMarkdown, parseHtml, type MarkdownLang } from '@site-lib/html-markdown';
import { createSite } from '../src/site.js';

const REPO_ROOT = resolve(import.meta.dirname, '../../..');
const PACKAGE_DIR = resolve(REPO_ROOT, 'packages/ui-native');
const LANDING = '/packages/ui-native/';
const LANGS: readonly MarkdownLang[] = ['en', 'pt-BR'];

const PAGES = Object.fromEntries(
  Object.entries(import.meta.glob('../src/pages/{_layout,_404,docs/**/*,packages/**/*}.tsx', { eager: true })).map(([file, module]) => [file.replace('../src', ''), module]),
);
const app = createSite(PAGES, {});
const get = async (path: string) => {
  const response = await app.fetch(new Request(`http://localhost${path}`, { headers: { accept: 'text/html' } }));
  expect(response.status, path).toBe(200);
  return response.text();
};

const { components, theme, rules } = uiNativeReference;
const readme = readFileSync(resolve(PACKAGE_DIR, 'README.md'), 'utf8');
const hrefsOf = (html: string) => [...html.matchAll(/\shref="([^"]+)"/g)].map((match) => decodeEntities(match[1]!));
/** The content of a page, without the header and the footer of the site. */
const contentOf = (html: string) => {
  const start = html.search(/class="pkg-page"|<article class="docs-guide"/);
  const end = html.indexOf('<footer', start);
  expect(start).toBeGreaterThan(-1);
  expect(end).toBeGreaterThan(start);
  return html.slice(start, end);
};
/** The HTML of one component in the reference: from its heading to the next one. */
const entryOf = (html: string, id: string) => {
  const start = html.indexOf(`<h2 id="${id}">`);
  expect(start, id).toBeGreaterThan(-1);
  const end = html.indexOf('<h2', start + 1);
  return html.slice(start, end === -1 ? undefined : end);
};

describe('data generated from @tupik/ui-native', () => {
  it('is what the package says now', () => {
    // After a change in the props, in specs/components.mjs or in AGENTS.md: `pnpm ui-native:reference`.
    const script = resolve(REPO_ROOT, 'scripts/build-ui-native-reference.mjs');
    expect(() => execFileSync(process.execPath, [script, '--check'], { stdio: 'pipe' })).not.toThrow();
    // The script type-checks the package to read its props.
  }, 60_000);

  it('has every sentence of the package in Portuguese, and no translation left over', () => {
    const inRules = (blocks: readonly RuleBlock[]): readonly string[] =>
      blocks.flatMap((block) => {
        if (block.kind === 'code') return [];
        if (block.kind === 'p') return [block.text];
        return block.kind === 'list' ? block.items : [...block.head, ...block.rows.flat()];
      });
    const texts = new Set([
      ...[theme, ...components].flatMap(({ props }) => props.map((prop) => prop.description)),
      ...components.flatMap(({ summary, use, avoid, accessibility }) => [summary, use, avoid, ...accessibility]),
      ...inRules(rules.intro),
      ...rules.sections.flatMap(({ title, blocks }) => [title, ...inRules(blocks)]),
    ]);
    const sentences = [...texts].filter((text) => !onlyCode(text));
    expect(sentences.filter((text) => !(text in referencePt)), 'sentences to translate in reference-pt.ts').toEqual([]);
    expect(Object.keys(referencePt).filter((text) => !sentences.includes(text)), 'translations to remove from reference-pt.ts').toEqual([]);
  });

  it('keeps every line of the AGENTS.md of the package', () => {
    const words = (text: string) => text.replace(/^\s*(?:- |\d+\. |#+ (?:\d+\. )?)|[|`*]/gm, ' ').replace(/\s+/g, ' ').trim();
    const page = words(
      [...rules.intro, ...rules.sections.flatMap(({ title, blocks }) => [{ kind: 'p', text: title } as const, ...blocks])]
        .map((block) => {
          if (block.kind === 'p') return block.text;
          if (block.kind === 'code') return block.code;
          return block.kind === 'list' ? block.items.join('\n') : [block.head, ...block.rows].map((row) => row.join(' ')).join('\n');
        })
        .join('\n'),
    );
    const file = readFileSync(resolve(PACKAGE_DIR, 'AGENTS.md'), 'utf8')
      .replace(/^# .*$/m, '')
      .replace(/^\| ---.*$/gm, '')
      .replace(/^```\w*$/gm, '');
    expect(page).toBe(words(file));
  });
});

describe('/docs/ui-native/reference/', () => {
  it('has an anchor for the theme and for each component, once', async () => {
    const html = await get(REFERENCE_PATH);
    const names = [...readme.slice(readme.indexOf('<!-- props:start'), readme.indexOf('<!-- props:end')).matchAll(/^### (\w+)$/gm)].map((match) => match[1]!);
    expect([theme.name, ...components.map(({ name }) => name)].sort()).toEqual([...names].sort());
    expect(components).toHaveLength(25);
    for (const name of names) {
      const id = componentId(name);
      expect(html.split(`id="${id}"`), id).toHaveLength(2);
      expect(entryOf(html, id)).toContain(`<span lang="en">${name}</span>`);
    }
  });

  it('shows every prop with its type, its default and whether it is required, in both languages', async () => {
    const html = await get(REFERENCE_PATH);
    // Backslash first, then the pipe, as a Markdown table cell needs; the reference data has no backslash today.
    const cell = (text: string) => text.replace(/[\\|]/g, '\\$&');
    const row = (prop: ReferenceProp, lang: MarkdownLang) => {
      const required = prop.required ? (lang === 'en' ? ' required' : ' obrigatória') : '';
      const description = lang === 'en' ? prop.description : referencePt[prop.description]!;
      return `| \`${prop.name}\`${required} | \`${cell(prop.type)}\` | ${prop.default === undefined ? '' : `\`${cell(prop.default)}\``} | ${cell(description)} |`;
    };
    for (const lang of LANGS) {
      for (const { name, props } of [theme, ...components]) {
        const markdown = htmlToMarkdown(entryOf(html, componentId(name)), { lang });
        const rows = markdown.split('\n').filter((line) => line.startsWith('| `'));
        expect(rows, `${name} (${lang})`).toEqual(props.map((prop) => row(prop, lang)));
      }
    }
  });

  it('shows the use, the example and the accessibility of each component', async () => {
    const html = await get(REFERENCE_PATH);
    for (const { name, summary, use, avoid, accessibility, example, inherits } of components) {
      const en = htmlToMarkdown(entryOf(html, componentId(name)), { lang: 'en' });
      const pt = htmlToMarkdown(entryOf(html, componentId(name)), { lang: 'pt-BR' });
      for (const text of [summary, use, avoid, ...accessibility]) {
        expect(en, name).toContain(text);
        expect(pt, name).toContain(referencePt[text]);
      }
      for (const markdown of [en, pt]) expect(markdown, name).toContain(`\`\`\`tsx\n${example}\n\`\`\``);
      if (inherits !== undefined) expect(en, name).toContain(`\`${inherits}\``);
    }
  });

  it('lists the accepted values of the types the tables link to', async () => {
    const html = await get(REFERENCE_PATH);
    const list = entryOf(html, 'accepted-values');
    expect(html).toContain('<a href="#accepted-values">ButtonVariant</a>');
    for (const [name, values] of Object.entries(uiNativeReference.values)) {
      expect(list).toContain(`<code>${name}</code></td><td>${values.map((value) => `<code>${value}</code>`).join(', ')}</td>`);
    }
  });
});

describe('/docs/ui-native/agents/', () => {
  it('shows every section of the AGENTS.md in both languages, with its example', async () => {
    const html = await get(AGENTS_PATH);
    expect(rules.sections.length).toBeGreaterThanOrEqual(8);
    for (const { title } of rules.sections) expect(html).toContain(`<span lang="en">${title}</span><span lang="pt-BR">${referencePt[title]}</span>`);
    const example = rules.sections.flatMap(({ blocks }) => blocks).find((block) => block.kind === 'code')!;
    for (const lang of LANGS) {
      const markdown = htmlToMarkdown(findElement(parseHtml(html), 'article', 'docs-guide')!, { lang });
      expect(markdown).toContain(`\`\`\`tsx\n${example.code}\n\`\`\``);
      // The order of preference is a numbered list.
      expect(markdown).toContain(lang === 'en' ? '1. **A component of this package**' : '1. **Um componente deste pacote**');
    }
  });

  it('links every component of the table to its reference', async () => {
    const hrefs = hrefsOf(contentOf(await get(AGENTS_PATH)));
    for (const { name } of components) expect(hrefs, name).toContain(componentHref(name));
    expect(hrefs).toContain(REFERENCE_PATH);
  });
});

describe('links of the @tupik/ui-native pages', () => {
  const PATHS = [LANDING, ...uiNativeGuides.map((guide) => `/docs/${guide.slug}/`)];

  it('keep the documentation in the site: GitHub has only the code of the demo and the changelog', async () => {
    for (const path of PATHS) {
      const github = hrefsOf(contentOf(await get(path))).filter((href) => href.startsWith('https://github.com/'));
      const allowed = (href: string) => href === CHANGELOG_URL || href.startsWith(DEMO_URL) || href.startsWith(DEMO_URL.replace('/tree/', '/blob/'));
      expect(github.filter((href) => !allowed(href)), path).toEqual([]);
    }
  });

  it('point at anchors that exist', async () => {
    const reference = await get(REFERENCE_PATH);
    let anchors = 0;
    for (const path of PATHS) {
      const html = await get(path);
      for (const href of hrefsOf(contentOf(html))) {
        const [target, id] = href.split('#');
        if (id === undefined || (target !== '' && target !== REFERENCE_PATH)) continue;
        expect(target === '' ? html : reference, `${path}: ${href}`).toContain(`id="${id}"`);
        anchors += 1;
      }
    }
    expect(anchors).toBeGreaterThan(75);
  });

  it('send each component of the landing, the reference button and the agents card to the site', async () => {
    const landing = packageLandings.find((item) => item.slug === 'ui-native')!;
    const html = contentOf(await get(LANDING));
    const parts = landing.parts!.groups.flatMap((group) => group.parts);
    expect(parts).toHaveLength(components.length);
    for (const { name } of parts) expect(html).toContain(`href="${REFERENCE_PATH}#${name.toLowerCase()}"><code>${name}</code>`);
    expect(landing.links?.[0]?.href).toBe(REFERENCE_PATH);
    expect(landing.benefits.items.find((item) => item.id === 'agents')?.href).toBe(AGENTS_PATH);
    expect(landing.cta.links?.map((link) => link.href)).toEqual(expect.arrayContaining([REFERENCE_PATH, AGENTS_PATH]));
  });

  it('have a Markdown twin in each language', async () => {
    for (const slug of ['ui-native/reference', 'ui-native/agents']) {
      const doc = docs.find((entry) => entry.slug === slug)!;
      for (const lang of LANGS) expect(await get(docMdHref(slug, lang))).toContain(`# ${lang === 'en' ? doc.title.en : doc.title.pt}\n`);
    }
  });
});
