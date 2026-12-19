import type { UiDocPage, UiGroup } from '@site-data/ui';
import { uiDocHref } from '@site-data/ui';
import { UI_CATALOG_PATH } from '@site-data/ui/catalog';
import { T } from '../shell/T.js';

/** A group with its pages, ready for the navigation. */
export type NavGroup = UiGroup & { readonly pages: readonly UiDocPage[] };

export interface UiNavProps {
  readonly groups: readonly NavGroup[];
  readonly active: string;
}

/** Grouped documentation links, shared by the desktop sidebar and the mobile drawer. */
export function UiNav({ groups, active }: UiNavProps) {
  return (
    <>
      {groups.map((group) => (
        <div class="sidebar-section" key={group.id}>
          <p class="sidebar-label">
            <T en={group.title.en} pt={group.title.pt} />
          </p>
          {group.id === 'components' && (
            <a class="sidebar-link" href={UI_CATALOG_PATH}>
              <T en="Visual catalog" pt="Catálogo visual" />
            </a>
          )}
          {group.pages.map((doc) => (
            <a
              class="sidebar-link"
              href={uiDocHref(doc.slug)}
              aria-current={doc.slug === active ? 'page' : undefined}
              key={doc.slug}
            >
              <T en={doc.title.en} pt={doc.title.pt} />
            </a>
          ))}
        </div>
      ))}
    </>
  );
}
