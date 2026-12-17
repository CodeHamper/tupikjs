import type { MarkdownHeading } from '@tupik/pages/content';

/** "On this page": the level 2 and 3 headings of the article, linked to their anchors. Shown from `xl` up. */
export function Toc({ items }: { readonly items: readonly MarkdownHeading[] }) {
  const headings = items.filter((item) => item.depth >= 2 && item.depth <= 3);
  if (headings.length === 0) return null;
  return (
    <aside class="hidden xl:block xl:sticky xl:self-start dc-toc" aria-label="On this page">
      <nav class="stack stack-sm" aria-label="On this page">
        <p class="menu-label">On this page</p>
        <div class="menu">
          {headings.map((item) => (
            <a key={item.id} class={item.depth === 3 ? 'menu-item pl-6 text-sm' : 'menu-item'} href={'#' + item.id}>
              {item.text}
            </a>
          ))}
        </div>
      </nav>
    </aside>
  );
}
