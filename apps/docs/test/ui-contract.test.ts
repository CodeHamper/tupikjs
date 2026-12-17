import { describe, expect, it } from 'vitest';
import { uiDocMdHref, uiDocs } from '@site-data/ui';
import { CONTRACT_HEADINGS, CONTRACT_SECTION_ID, contractComponents } from '@site-data/ui/contract';
import { uiManifest } from '@site-data/ui/manifest';
import { uiLlmsFull, uiPageMarkdown } from '@site-lib/ui-page-markdown';
import { createSite } from '../src/site.js';
import layout from '../src/pages/_layout.js';
import uiDocPage from '../src/pages/ui/docs/[slug].js';
import uiDocMarkdown from '../src/pages/ui/docs/[slug].md.js';
import uiDocMarkdownPt from '../src/pages/ui/docs/[slug].pt-BR.md.js';

const app = createSite(
  {
    '/pages/ui/docs/[slug].tsx': uiDocPage,
    '/pages/ui/docs/[slug].md.tsx': uiDocMarkdown,
    '/pages/ui/docs/[slug].pt-BR.md.tsx': uiDocMarkdownPt,
    '/pages/_layout.tsx': layout,
  },
  {},
);

async function get(path: string) {
  return app.fetch(new Request(`http://localhost${path}`, { headers: { accept: 'text/html' } }));
}

describe('component contract in the UI docs', () => {
  const withContract = uiDocs.filter((doc) => contractComponents(doc.slug).length > 0);

  it('uses the anchor the manifest links to', () => {
    for (const component of uiManifest.components) expect(component.doc.url.endsWith(`/#${CONTRACT_SECTION_ID}`), component.id).toBe(true);
  });

  it('covers every component of the manifest, each on one page', () => {
    const shown = withContract.flatMap((doc) => contractComponents(doc.slug).map((component) => component.id));
    expect([...shown].sort()).toEqual(uiManifest.components.map((component) => component.id));
  });

  it('gives every page of the Components group a contract', () => {
    const components = uiDocs.filter((doc) => doc.group === 'components');
    expect(components.length).toBeGreaterThan(5);
    for (const doc of components) expect(contractComponents(doc.slug).length, doc.slug).toBeGreaterThan(0);
  });

  it('adds one contract section per page, last, with a stable anchor', () => {
    for (const doc of uiDocs) {
      const sections = doc.sections.filter((section) => section.id === CONTRACT_SECTION_ID);
      expect(sections.length, doc.slug).toBe(contractComponents(doc.slug).length > 0 ? 1 : 0);
      if (sections.length === 1) expect(doc.sections.at(-1)?.id, doc.slug).toBe(CONTRACT_SECTION_ID);
      expect(new Set(doc.sections.map((section) => section.id)).size, doc.slug).toBe(doc.sections.length);
    }
  });

  it('writes the required sections for every component, in English and in Portuguese', () => {
    for (const doc of withContract) {
      for (const [lang, k] of [['en', 'en'], ['pt-BR', 'pt']] as const) {
        const markdown = uiPageMarkdown(doc, lang);
        const contract = markdown.slice(markdown.indexOf(`## ${k === 'en' ? 'Component contract' : 'Contrato dos componentes'}`));
        expect(contract.startsWith('## '), `${doc.slug} ${lang}`).toBe(true);
        const parts = contract.split(/^### /m).slice(1);
        const components = contractComponents(doc.slug);
        expect(parts.length, `${doc.slug} ${lang}`).toBe(components.length);
        components.forEach((component, index) => {
          const part = parts[index] ?? '';
          const where = `${doc.slug} ${lang} ${component.id}`;
          expect(part.startsWith(`${component.name[k]}\n`), where).toBe(true);
          expect(part, where).toContain(component.description[k]);
          expect(part, where).toContain(`\`${component.selector}\``);
          const headings = [...part.matchAll(/^#### (.+)$/gm)].map((match) => match[1]);
          expect(headings, where).toEqual(CONTRACT_HEADINGS.map((heading) => heading[k]));
          for (const cls of component.classes) expect(part, where).toContain(`| \`.${cls.name}\` |`);
          for (const attribute of component.attributes) expect(part, where).toContain(`\`${attribute.name}\``);
          for (const token of component.tokens) expect(part, where).toContain(`\`${token}\``);
          for (const rule of [...component.usage.do, ...component.usage.dont]) expect(part, where).toContain(rule[k]);
          if (component.accessibility.applicable) {
            for (const note of component.accessibility.notes) expect(part, where).toContain(note[k]);
          } else {
            expect(part, where).toContain(component.accessibility.reason[k]);
            expect(component.accessibility.reason[k], where).toMatch(k === 'en' ? /^Not applicable/ : /^Não se aplica/);
          }
        });
      }
    }
  });

  it('renders the contract in the HTML page in both languages and in the Markdown twins', async () => {
    for (const doc of withContract) {
      const html = await (await get(`/ui/docs/${doc.slug}/`)).text();
      expect(html, doc.slug).toContain(`id="${CONTRACT_SECTION_ID}"`);
      expect(html, doc.slug).toContain('Component contract');
      expect(html, doc.slug).toContain('Contrato dos componentes');
      for (const heading of CONTRACT_HEADINGS) {
        expect(html, doc.slug).toContain(`<h4>${heading.en}</h4>`);
        expect(html, doc.slug).toContain(`<h4>${heading.pt}</h4>`);
      }
      for (const component of contractComponents(doc.slug)) {
        expect(html, `${doc.slug} ${component.id}`).toContain(`<h3>${component.name.en}</h3>`);
        expect(html, `${doc.slug} ${component.id}`).toContain(`<h3>${component.name.pt}</h3>`);
      }
      const en = await get(uiDocMdHref(doc.slug));
      expect(await en.text(), doc.slug).toBe(uiPageMarkdown(doc, 'en'));
      const pt = await (await get(uiDocMdHref(doc.slug, 'pt-BR'))).text();
      expect(pt, doc.slug).toContain('## Contrato dos componentes');
    }
  });

  it('reaches llms-full.txt', () => {
    const full = uiLlmsFull();
    expect(full).toContain('## Component contract');
    expect(full.match(/^#### Accessibility$/gm)?.length).toBe(uiManifest.components.length);
  });
});
