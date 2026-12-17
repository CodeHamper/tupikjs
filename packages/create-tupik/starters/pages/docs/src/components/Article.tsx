import type { ComponentChildren } from 'preact';
import Helpful from '../islands/Helpful.js';
import type { DocLink } from '../content/collection.js';
import { Breadcrumbs } from './Breadcrumbs.js';
import { DocNav } from './DocNav.js';

export interface ArticleProps {
  readonly slug: string;
  readonly title: string;
  readonly description: string;
  readonly section: string;
  /** ISO date from the frontmatter (`updated: 2026-12-09`). */
  readonly updated: string;
  /** Rendered body. The built-in renderer escapes raw HTML, so this is safe to insert. */
  readonly html: string;
  /** The body of an MDX page, already a component; when present it replaces `html`. */
  readonly children?: ComponentChildren;
  readonly editHref: string;
  readonly prev: DocLink | null;
  readonly next: DocLink | null;
}

const dateFormat = new Intl.DateTimeFormat('en', { dateStyle: 'long', timeZone: 'UTC' });

/** The article: breadcrumbs, heading, the rendered body, feedback, then the previous and next pages. */
export function Article({ slug, title, description, section, updated, html, children, editHref, prev, next }: ArticleProps) {
  return (
    <article class="stack stack-lg min-w-0 lg:col-span-3 xl:col-span-2">
      <Breadcrumbs crumbs={[{ label: 'Docs', href: '/' }, { label: section }, { label: title }]} />
      <header class="stack stack-sm dc-article-head">
        <span class="eyebrow">{section}</span>
        <h1 class="headline">{title}</h1>
        <p class="lead">{description}</p>
        <p class="dc-label">
          Last updated <time datetime={updated}>{dateFormat.format(new Date(updated))}</time> ·{' '}
          <a href={editHref}>Edit this page</a>
        </p>
      </header>
      {children === undefined ? <div class="prose dc-prose" dangerouslySetInnerHTML={{ __html: html }} /> : <div class="prose dc-prose">{children}</div>}
      <Helpful slug={slug} editHref={editHref} />
      <DocNav prev={prev} next={next} />
    </article>
  );
}
