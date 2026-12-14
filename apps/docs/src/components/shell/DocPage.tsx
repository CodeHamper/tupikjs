import type { ComponentChildren } from 'preact';
import { T } from './T.js';
import type { DocPage as DocPageEntry } from '@site-data/docs';

export interface DocPageProps {
  readonly doc: DocPageEntry;
  readonly lead: { readonly en: string; readonly pt: string };
  readonly children: ComponentChildren;
}

/** Documentation article: a header (path eyebrow, title, lead) followed by the body. The docs layout provides the shell, TOC and pager. */
export function DocPage({ doc, lead, children }: DocPageProps) {
  return (
    <article class="docs-guide" data-doc-section={doc.section} data-pagefind-body>
      <header class="docs-guide__header">
        <p class="docs-guide__eyebrow">$ cat docs/{doc.slug}.md</p>
        <h1>
          <T en={doc.title.en} pt={doc.title.pt} />
        </h1>
        <p class="docs-guide__lead">
          <T en={lead.en} pt={lead.pt} />
        </p>
      </header>
      {children}
    </article>
  );
}
