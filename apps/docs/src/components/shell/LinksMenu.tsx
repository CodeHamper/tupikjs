import type { Localized } from '@site-data/i18n';
import type { NavPanelSection } from '@site-data/nav';
import { Icon } from './Icon.js';
import { NavMenu } from './NavMenu.js';
import { T } from './T.js';

export interface LinksMenuProps {
  readonly id: string;
  readonly label: Localized;
  readonly active: boolean;
  /** Caminho atual, para marcar o link da página aberta com `aria-current`. */
  readonly path?: string | undefined;
  readonly sections: readonly NavPanelSection[];
  /** Link e nota do rodapé do painel. */
  readonly footer: { readonly href: string; readonly label: Localized; readonly note: Localized };
}

const isExternal = (href: string) => href.startsWith('http');

/** Só um link por painel leva `aria-current`: o primeiro cujo destino é a página aberta. */
function currentHref(sections: readonly NavPanelSection[], path: string | undefined): string | undefined {
  if (path === undefined) return undefined;
  return sections.flatMap((section) => section.items).find((entry) => entry.href === path)?.href;
}

/** Painel de links em colunas (Produtos e Recursos): título por coluna, e cada link com uma linha de descrição. */
export function LinksMenu({ id, label, active, path, sections, footer }: LinksMenuProps) {
  const current = currentHref(sections, path);
  let marked = false;
  const mark = (href: string) => {
    if (marked || href !== current) return undefined;
    marked = true;
    return 'page' as const;
  };
  return (
    <NavMenu id={id} label={label} active={active}>
      <div class="nav-menu__groups nav-menu__groups--even" style={{ '--nav-columns': String(sections.length) }}>
        {sections.map((section) => {
          const titleId = `${id}-${section.id}`;
          return (
            <div class="nav-menu__group" role="group" aria-labelledby={titleId} data-section={section.id} data-family={section.family} key={section.id}>
              {section.href ? (
                <a class="nav-menu__title" id={titleId} href={section.href}>
                  <T en={section.title.en} pt={section.title.pt} />
                </a>
              ) : (
                <p class="nav-menu__title" id={titleId}>
                  <T en={section.title.en} pt={section.title.pt} />
                </p>
              )}
              {section.lead && (
                <p class="nav-menu__lead">
                  <T en={section.lead.en} pt={section.lead.pt} />
                </p>
              )}
              <ul class="nav-menu__list">
                {section.items.map((entry) => (
                  <li key={entry.href}>
                    <a
                      class="nav-menu__item"
                      href={entry.href}
                      aria-current={mark(entry.href)}
                      {...(isExternal(entry.href) ? { rel: 'noopener' } : {})}
                    >
                      <span class="nav-menu__name nav-menu__name--plain">
                        <T en={entry.name.en} pt={entry.name.pt} />
                      </span>
                      <span class="nav-menu__text">
                        <T en={entry.text.en} pt={entry.text.pt} />
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
      <div class="nav-menu__footer">
        <a class="nav-menu__all" href={footer.href}>
          <T en={footer.label.en} pt={footer.label.pt} />
          <Icon name="arrow-right" class="icon icon-sm" />
        </a>
        <span class="nav-menu__count">
          <T en={footer.note.en} pt={footer.note.pt} />
        </span>
      </div>
    </NavMenu>
  );
}
