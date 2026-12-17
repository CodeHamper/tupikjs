import type { ComponentChildren } from 'preact';
import type { Localized } from '@site-data/i18n';
import { Icon } from './Icon.js';
import { T } from './T.js';

export interface NavMenuProps {
  /** Id do painel (`aria-controls` do botão). */
  readonly id: string;
  /** Rótulo do botão no cabeçalho. */
  readonly label: Localized;
  /** A página atual fica dentro deste menu. */
  readonly active: boolean;
  readonly children: ComponentChildren;
}

/**
 * Item do cabeçalho que abre um painel: botão de divulgação (`aria-expanded` + `aria-controls`) e o painel logo
 * depois dele no DOM, para a ordem do Tab seguir a leitura. Flutuante no desktop, lista que expande no menu móvel.
 * O comportamento fica em nav-menu-script.ts, emitido uma vez pelo cabeçalho.
 */
export function NavMenu({ id, label, active, children }: NavMenuProps) {
  return (
    <div class="nav-menu" data-nav-menu={id}>
      <button
        type="button"
        class="nav-menu__toggle"
        aria-expanded="false"
        aria-controls={id}
        {...(active ? { 'data-current': 'true' } : {})}
      >
        <T en={label.en} pt={label.pt} />
        <Icon name="chevron-down" class="icon icon-sm nav-menu__chevron" />
      </button>
      <div class="nav-menu__panel" id={id}>
        {children}
      </div>
    </div>
  );
}
