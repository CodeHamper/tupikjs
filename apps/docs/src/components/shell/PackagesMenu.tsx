import { catalogGroups } from '@site-data/package-pages/catalog';
import type { Localized } from '@site-data/i18n';
import { Icon } from './Icon.js';
import { T } from './T.js';
import { PACKAGES_MENU_SCRIPT } from './packages-menu-script.js';

export interface PackagesMenuProps {
  /** Rótulo do botão no cabeçalho ("Packages" / "Pacotes"). */
  readonly label: Localized;
  /** Índice de todos os pacotes, ligado no rodapé do painel. */
  readonly href: string;
  /** O item do menu é a seção atual (qualquer página em /packages). */
  readonly active: boolean;
  /** Caminho atual, para marcar o pacote aberto com `aria-current`. */
  readonly path?: string | undefined;
}

const PANEL_ID = 'packages-menu';

/** Grupo com mais pacotes que isto ocupa duas colunas no painel, para o painel não ficar mais alto que a tela. */
const WIDE_GROUP = 6;

const current = (path: string | undefined, href: string) => (path === href ? 'page' : undefined);

/** Item "Pacotes" do cabeçalho: botão de divulgação com um painel por grupo do catálogo (flutuante no desktop, lista no menu móvel). */
export function PackagesMenu({ label, href, active, path }: PackagesMenuProps) {
  return (
    <div class="nav-menu" data-nav-menu>
      <button
        type="button"
        class="nav-menu__toggle"
        aria-expanded="false"
        aria-controls={PANEL_ID}
        {...(active ? { 'data-current': 'true' } : {})}
      >
        <T en={label.en} pt={label.pt} />
        <Icon name="chevron-down" class="icon icon-sm nav-menu__chevron" />
      </button>
      <div class="nav-menu__panel" id={PANEL_ID} hidden>
        <div class="nav-menu__groups">
          {catalogGroups.map((group) => (
            <div class={`nav-menu__group${group.items.length > WIDE_GROUP ? ' nav-menu__group--wide' : ''}`} role="group" aria-labelledby={`${PANEL_ID}-${group.id}`} key={group.id}>
              <a class="nav-menu__title" id={`${PANEL_ID}-${group.id}`} href={group.href}>
                <T en={group.title.en} pt={group.title.pt} />
              </a>
              <ul class="nav-menu__list">
                {group.items.map((item) => (
                  <li key={item.name}>
                    <a class="nav-menu__item" href={item.href} aria-current={current(path, item.href)}>
                      <span class="nav-menu__name">{item.name}</span>
                      <span class="nav-menu__text">
                        <T en={item.text.en} pt={item.text.pt} />
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <a class="nav-menu__all" href={href} aria-current={current(path, href)}>
          <T en="All packages" pt="Todos os pacotes" />
          <Icon name="arrow-right" class="icon icon-sm" />
        </a>
      </div>
      <script dangerouslySetInnerHTML={{ __html: PACKAGES_MENU_SCRIPT }} />
    </div>
  );
}
