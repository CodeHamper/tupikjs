import { SECTION_BLURBS } from '../data/home.js';
import type { NavGroup } from '../content/collection.js';

/** One card per section on the docs home, listing its pages in reading order. */
export function SectionCards({ groups }: { readonly groups: readonly NavGroup[] }) {
  return (
    <div class="grid-auto grid-auto-lg">
      {groups.map((group) => {
        const id = 'section-' + group.section.toLowerCase().replace(/\s+/g, '-');
        return (
          <section key={group.section} class="card dc-section" aria-labelledby={id}>
            <div class="card-body stack stack-sm">
              <span class="eyebrow">{group.pages.length} pages</span>
              <h2 class="title" id={id}>
                {group.section}
              </h2>
              <p class="text-sm text-muted">{SECTION_BLURBS[group.section]}</p>
              <ul class="stack stack-xs">
                {group.pages.map((page) => (
                  <li key={page.slug}>
                    <a class="text-sm" href={page.href}>
                      {page.title}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        );
      })}
    </div>
  );
}
