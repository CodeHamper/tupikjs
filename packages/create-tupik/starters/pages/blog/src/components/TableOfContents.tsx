interface TocItem {
  readonly depth: number;
  readonly id: string;
  readonly text: string;
}

/** The headings of the post as a side menu; level-three headings are smaller and muted. */
export function TableOfContents({ items }: { readonly items: readonly TocItem[] }) {
  if (items.length === 0) return null;
  return (
    <nav class="menu bl-toc" aria-label="In this article">
      <p class="menu-label">In this article</p>
      {items.map((item) => (
        <a key={item.id} class={item.depth === 3 ? 'menu-item text-sm text-muted' : 'menu-item'} href={'#' + item.id}>
          {item.text}
        </a>
      ))}
    </nav>
  );
}
