import { definePage, notFound } from '@tupik/pages';
import * as s from '@tupik/schema/builders';
import { uiDocs } from '@site-data/ui';
import { uiPageMarkdown } from './ui-page-markdown.js';

type Lang = 'en' | 'pt-BR';

/** Markdown twin routes load a response, so their cut schema declares no rendered props. */
const NoProps = s.object({});

/** The Markdown twin of every UI docs page, in one language, as a page route. */
export function uiMarkdownPage(lang: Lang) {
  return definePage({
    access: 'public',
    props: NoProps,
    prerender: () => uiDocs.map(({ slug }) => ({ slug })),
    load: (ctx) => {
      const doc = uiDocs.find((entry) => entry.slug === (ctx.params['slug'] ?? ''));
      if (doc === undefined) return notFound();
      return new Response(uiPageMarkdown(doc, lang), {
        headers: { 'content-type': 'text/markdown; charset=utf-8' },
      });
    },
    component: () => null,
  });
}
