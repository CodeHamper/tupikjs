import Helpful from '../islands/Helpful.js';
import type { DocLink } from '../data/docs.js';
import { DocNav } from './DocNav.js';
import { Sidebar } from './Sidebar.js';

interface ArticleProps {
  readonly slug: string;
  readonly section: string;
  readonly title: string;
  readonly paragraphs: readonly string[];
  readonly prev: DocLink | null;
  readonly next: DocLink | null;
}

/** Sidebar on the left, the article and its previous/next links on the right. */
export function Article({ slug, section, title, paragraphs, prev, next }: ArticleProps) {
  return (
    <div class="container section grid gap-10 lg:grid-cols-4">
      <Sidebar slug={slug} />
      <article class="stack stack-lg lg:col-span-3">
        <div class="stack stack-sm">
          <span class="eyebrow">{section}</span>
          <h1 class="headline">{title}</h1>
        </div>
        <div class="prose">
          {paragraphs.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </div>
        <Helpful page={title} />
        <DocNav prev={prev} next={next} />
      </article>
    </div>
  );
}
