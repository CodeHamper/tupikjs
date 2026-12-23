import { definePage, notFound } from '@tupik/pages';
import * as s from '@tupik/schema/builders';
import { docSections, docs, docsIndexMeta, type DocPage } from '@site-data/docs';
import { SITE_URL } from '@site-data/site';
import { findElement, htmlToMarkdown, parseHtml, type MarkdownLang } from './html-markdown.js';
import { pageHtml } from './site-services.js';

const key = (lang: MarkdownLang): 'en' | 'pt' => (lang === 'en' ? 'en' : 'pt');

/** Canonical path of a docs page and of its Markdown twins. */
export const docHref = (slug: string): string => `/docs/${slug}/`;
export const docMdHref = (slug: string, lang: MarkdownLang = 'en'): string =>
  lang === 'en' ? `/docs/${slug}.md` : `/docs/${slug}.pt-BR.md`;

/**
 * One docs page in Markdown: the article the HTML page renders, in one language, without the site shell.
 * Returns undefined when the HTML has no docs article.
 */
export function docMarkdown(doc: DocPage, html: string, lang: MarkdownLang): string | undefined {
  const article = findElement(parseHtml(html), 'article', 'docs-guide');
  if (article === undefined) return undefined;
  const k = key(lang);
  const url = `${SITE_URL}${docHref(doc.slug)}`;
  const body = htmlToMarkdown(article, {
    lang,
    baseUrl: url,
    // The title is written from the docs entry above; the eyebrow is decoration.
    skip: (element) => element.tag === 'h1' || (element.attrs['class'] ?? '').split(/\s+/).includes('docs-guide__eyebrow'),
  });
  return [`# ${doc.title[k]}`, '', `> ${doc.description[k]}`, '', `${lang === 'en' ? 'Source' : 'Fonte'}: ${url}`, '', body].join('\n');
}

/**
 * The folder of /docs one twin route answers: `''` for `/docs/<slug>.md`, or a group served one level down
 * (`/docs/middleware/<slug>.md`). Each folder holds its `[slug].md.tsx` and `[slug].pt-BR.md.tsx` next to the HTML route.
 */
export type DocMarkdownFolder = '' | 'middleware' | 'recipes' | 'ui-native';

export const DOC_MARKDOWN_FOLDERS: readonly DocMarkdownFolder[] = ['', 'middleware', 'recipes', 'ui-native'];

const folderPrefix = (folder: DocMarkdownFolder): string => (folder === '' ? '' : `${folder}/`);

/** The last segment of every docs slug that lives directly in a folder. */
function folderSlugs(folder: DocMarkdownFolder): readonly string[] {
  const prefix = folderPrefix(folder);
  return docs
    .filter((doc) => doc.slug.startsWith(prefix) && !doc.slug.slice(prefix.length).includes('/'))
    .map((doc) => doc.slug.slice(prefix.length));
}

/** Markdown twin routes load a response, so their cut schema declares no rendered props. */
const NoProps = s.object({});

/** The Markdown twin of every docs page of a folder, in one language, as a page route. */
export function docMarkdownPage(lang: MarkdownLang, folder: DocMarkdownFolder) {
  const slugs = folderSlugs(folder);
  return definePage({
    access: 'public',
    props: NoProps,
    prerender: () => slugs.map((slug) => ({ slug })),
    load: async (ctx) => {
      const param = ctx.params['slug'] ?? '';
      if (!slugs.includes(param)) return notFound();
      const slug = `${folderPrefix(folder)}${param}`;
      const doc = docs.find((entry) => entry.slug === slug);
      if (doc === undefined) return notFound();
      const html = await pageHtml(ctx, docHref(slug));
      const markdown = html === undefined ? undefined : docMarkdown(doc, html, lang);
      if (markdown === undefined) return notFound();
      return new Response(markdown, { headers: { 'content-type': 'text/markdown; charset=utf-8' } });
    },
    component: () => null,
  });
}

/** Index of the docs in the llms.txt format (llmstxt.org): every page as its Markdown twin, in English with the PT link. */
export function docsLlmsTxt(): string {
  const lines = [
    '# Tupik documentation',
    '',
    `> ${docsIndexMeta.description.en}`,
    '',
    'Every documentation page has a Markdown twin with the same content and no site shell. To get it, replace the trailing',
    'slash of the page address with `.md` (English) or `.pt-BR.md` (Portuguese).',
    '',
  ];
  for (const section of [...docSections].sort((a, b) => a.order - b.order)) {
    const pages = docs.filter((doc) => doc.section === section.id).sort((a, b) => a.order - b.order);
    if (pages.length === 0) continue;
    lines.push(`## ${section.title.en}`, '');
    for (const doc of pages) {
      lines.push(`- [${doc.title.en}](${SITE_URL}${docMdHref(doc.slug)}): ${doc.description.en} ([pt-BR](${SITE_URL}${docMdHref(doc.slug, 'pt-BR')}))`);
    }
    lines.push('');
  }
  lines.push(
    '## Files',
    '',
    `- [Project index](${SITE_URL}/llms.txt) and [full text for language models](${SITE_URL}/llms-full.txt)`,
    `- [Tupik UI index](${SITE_URL}/ui/llms.txt)`,
    '',
  );
  return lines.join('\n');
}
