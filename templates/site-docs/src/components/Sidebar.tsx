import { DOC_PAGES, SECTIONS } from '../data/docs.js';

export function Sidebar({ slug }: { readonly slug: string }) {
  return (
    <aside class="stack stack-lg" aria-label="Documentation">
      {SECTIONS.map((section) => (
        <nav key={section} class="sidebar-section" aria-label={section}>
          <p class="sidebar-label">{section}</p>
          {DOC_PAGES.filter((page) => page.section === section).map((page) => (
            <a key={page.slug} class="sidebar-link" href={'/docs/' + page.slug} aria-current={page.slug === slug ? 'page' : undefined}>
              {page.title}
            </a>
          ))}
        </nav>
      ))}
    </aside>
  );
}
