import type { NavGroup } from '../content/collection.js';

interface SidebarProps {
  readonly groups: readonly NavGroup[];
  /** Slug of the open page: its link gets `aria-current="page"`. */
  readonly current: string;
}

function NavList({ groups, current }: SidebarProps) {
  return (
    <nav class="stack stack-lg dc-nav" aria-label="Sections">
      {groups.map((group) => (
        <div key={group.section} class="sidebar-section">
          <p class="sidebar-label">{group.section}</p>
          {group.pages.map((page) => (
            <a key={page.slug} class="sidebar-link" href={page.href} aria-current={page.slug === current ? 'page' : undefined}>
              {page.title}
            </a>
          ))}
        </div>
      ))}
    </nav>
  );
}

/** Desktop: a sticky column. Below `lg` the same list folds into a disclosure above the article. */
export function Sidebar({ groups, current }: SidebarProps) {
  return (
    <>
      <details class="card card-muted card-compact lg:hidden dc-sidebar-mobile">
        <summary class="btn btn-block">Browse the docs</summary>
        <div class="card-body">
          <NavList groups={groups} current={current} />
        </div>
      </details>
      <aside class="hidden lg:block lg:sticky lg:self-start dc-sidebar" aria-label="Documentation">
        <NavList groups={groups} current={current} />
      </aside>
    </>
  );
}
