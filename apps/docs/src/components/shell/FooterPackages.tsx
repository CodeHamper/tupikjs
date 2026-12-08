import { PRODUCT_FAMILY_BY_GROUP } from '@site-data/families';
import { PACKAGES_PATH } from '@site-data/package-pages';
import { catalogGroups } from '@site-data/package-pages/catalog';
import { T } from './T.js';

/**
 * Coluna "packages/" do rodapé: um link por grupo do catálogo, com a cor da família e a contagem de pacotes.
 * A lista completa fica no índice e no menu; aqui o rodapé só aponta o caminho.
 */
export function FooterPackages() {
  return (
    <nav class="site-footer__packages" aria-label="Packages" data-aria-en="Packages" data-aria-pt="Pacotes">
      <p class="site-footer__label">
        <T en="packages/" pt="pacotes/" />
      </p>
      <ul class="site-footer__package-groups">
        {catalogGroups.map((group) => (
          <li key={group.id} data-family={PRODUCT_FAMILY_BY_GROUP[group.id]}>
            <a class="site-footer__group" href={group.href}>
              <span class="site-footer__group-dot" aria-hidden="true" />
              <span class="site-footer__group-name">
                <T en={group.title.en} pt={group.title.pt} />
              </span>
              <span class="site-footer__group-count">{group.items.length}</span>
            </a>
          </li>
        ))}
      </ul>
      <a class="site-footer__all" href={PACKAGES_PATH}>
        <T en="All packages" pt="Todos os pacotes" />
        <span aria-hidden="true">→</span>
      </a>
    </nav>
  );
}
