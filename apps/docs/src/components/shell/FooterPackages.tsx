import { PACKAGES_PATH } from '@site-data/package-pages';
import { catalogGroups } from '@site-data/package-pages/catalog';
import { T } from './T.js';

/** Coluna "packages/" do rodapé: cada grupo do catálogo com os nomes dos pacotes, a mesma fonte do índice e do menu. */
export function FooterPackages() {
  return (
    <nav class="site-footer__packages" aria-label="Packages" data-aria-en="Packages" data-aria-pt="Pacotes">
      <p class="site-footer__label">
        <T en="packages/" pt="pacotes/" />
      </p>
      <div class="site-footer__package-groups">
        {catalogGroups.map((group) => (
          <div class="site-footer__package-group" key={group.id}>
            <a class="site-footer__group" href={group.href}>
              <T en={group.title.en} pt={group.title.pt} />
            </a>
            <ul>
              {group.items.map((item) => (
                <li key={item.name}>
                  <a href={item.href}>{item.name}</a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <a class="site-footer__all" href={PACKAGES_PATH}>
        <T en="All packages" pt="Todos os pacotes" />
        <span aria-hidden="true">→</span>
      </a>
    </nav>
  );
}
