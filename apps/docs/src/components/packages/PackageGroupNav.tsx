import type { CatalogGroup } from '@site-data/package-pages/catalog';
import { T } from '../shell/T.js';

/** Atalhos para a seção de cada grupo no índice de /packages/, logo abaixo do herói. */
export function PackageGroupNav({ groups }: { readonly groups: readonly CatalogGroup[] }) {
  return (
    <nav class="container package-groups-nav" aria-label="Package groups" data-aria-en="Package groups" data-aria-pt="Grupos de pacotes">
      <ul class="cluster">
        {groups.map((group) => (
          <li key={group.id}>
            <a class="chip package-groups-nav__link" href={`#${group.id}`}>
              <T en={group.title.en} pt={group.title.pt} />
              <span class="package-groups-nav__count">{group.items.length}</span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
