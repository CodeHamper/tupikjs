import type { CatalogGroup } from '@site-data/package-pages/catalog';
import { PRODUCT_FAMILY_BY_GROUP } from '@site-data/families';
import { Icon } from '../shell/Icon.js';
import { T } from '../shell/T.js';

/** Atalhos para a seção de cada grupo no índice de /packages/, logo abaixo do herói. */
export function PackageGroupNav({ groups }: { readonly groups: readonly CatalogGroup[] }) {
  return (
    <nav class="container package-groups-nav" aria-label="Package groups" data-aria-en="Package groups" data-aria-pt="Grupos de pacotes">
      <ul class="cluster">
        {groups.map((group) => (
          <li key={group.id} data-family={PRODUCT_FAMILY_BY_GROUP[group.id]}>
            <a class="chip package-groups-nav__link" href={`#${group.id}`}>
              <span class="package-groups-nav__title">
                <T en={group.title.en} pt={group.title.pt} />
              </span>
              <span class="package-groups-nav__count">{group.items.length}</span>
              <Icon name="arrow-down" class="icon icon-sm package-groups-nav__arrow" />
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
