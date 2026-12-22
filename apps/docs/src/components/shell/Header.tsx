import { Fragment } from 'preact';
import { T } from './T.js';
import { Mascot } from './Mascot.js';
import { LinksMenu } from './LinksMenu.js';
import { PackagesMenu } from './PackagesMenu.js';
import { NAV_MENU_SCRIPT } from './nav-menu-script.js';
import { SEARCH_SHORTCUT_SCRIPT } from './search-shortcut-script.js';
import DocsSearch from '../../islands/search-docs.js';
import { VERSION } from '@site-data/site';
import { UI_VERSION } from '@site-data/ui';
import {
  activeFromPath,
  DOCS_LINKS,
  HEADER_CTA,
  NAV_GROUPS,
  PANEL_FOOTERS,
  PRODUCT_SECTIONS,
  RESOURCE_SECTIONS,
  SHOWCASE_LINKS,
  type NavKey,
  type NavLink,
} from '@site-data/nav';
import type { FamilyId } from '@site-data/families';

export interface HeaderProps {
  readonly context?: 'docs' | 'showcase';
  readonly current?: NavKey;
  readonly path?: string;
  /** Família da página: pinta o item ativo do menu com a cor dela (ver styles/family.css). */
  readonly family?: FamilyId | undefined;
}

/** Painel de um item do menu: o catálogo de pacotes, ou as colunas de links de Produtos e Recursos. */
function MenuItem({ link, active, path }: { readonly link: NavLink; readonly active: boolean; readonly path: string | undefined }) {
  if (link.menu === 'packages') return <PackagesMenu label={link.label} href={link.href} active={active} path={path} />;
  const products = link.menu === 'products';
  return (
    <LinksMenu
      id={products ? 'products-menu' : 'resources-menu'}
      label={link.label}
      active={active}
      path={path}
      sections={products ? PRODUCT_SECTIONS : RESOURCE_SECTIONS}
      footer={products ? PANEL_FOOTERS.products : PANEL_FOOTERS.resources}
    />
  );
}

export function Header({ context = 'docs', current, path, family }: HeaderProps) {
  const showcase = context === 'showcase';
  const links = showcase ? SHOWCASE_LINKS : DOCS_LINKS;
  const active = current ?? activeFromPath(path, showcase);
  return (
    <header class="site-header" data-context={context} data-family={family}>
      <div class="site-header__inner">
        <a
          class="brand"
          href={showcase ? '/ui/' : '/'}
          aria-label={showcase ? 'Tupik UI home' : 'Tupik home'}
          data-aria-en={showcase ? 'Tupik UI home' : 'Tupik home'}
          data-aria-pt={showcase ? 'Tupik UI, página inicial' : 'Tupik, página inicial'}
        >
          <Mascot size="sm" />
          <span class="brand__word">
            tupik<span class="brand__cursor" aria-hidden="true">_</span>
            {showcase && <span class="brand__suffix">ui</span>}
          </span>
        </a>
        <span class="badge" title="Version on npm">
          {showcase ? UI_VERSION : `v${VERSION}`}
        </span>

        <div class="site-menu" id="site-menu">
          <nav
            class="site-nav"
            aria-label={showcase ? 'Tupik UI' : 'Main navigation'}
            data-aria-en={showcase ? 'Tupik UI' : 'Main navigation'}
            data-aria-pt={showcase ? 'Tupik UI' : 'Navegação principal'}
          >
            {NAV_GROUPS.map((group, index) => {
              const groupLinks = links.filter((link) => link.group === group);
              return (
                <Fragment key={group}>
                  {index > 0 && <span class="site-nav__divider" aria-hidden="true" />}
                  {groupLinks.map((link) =>
                    link.menu ? (
                      <MenuItem link={link} active={active === link.key} path={path} key={link.key} />
                    ) : (
                      <a href={link.href} aria-current={active === link.key ? 'page' : undefined} key={link.key}>
                        <T en={link.label.en} pt={link.label.pt} />
                      </a>
                    ),
                  )}
                </Fragment>
              );
            })}
          </nav>
          <DocsSearch />
          {!showcase && (
            <a class="site-cta" href={HEADER_CTA.href} aria-current={path === HEADER_CTA.href ? 'page' : undefined}>
              <T en={HEADER_CTA.label.en} pt={HEADER_CTA.label.pt} />
            </a>
          )}
        </div>

        <div class="lang-switch" role="group" aria-label="Language" data-aria-en="Language" data-aria-pt="Idioma">
          <button type="button" class="lang-switch__btn" data-set-lang="en" aria-pressed="true" title="English">
            EN
          </button>
          <button
            type="button"
            class="lang-switch__btn"
            data-set-lang="pt-BR"
            aria-pressed="false"
            title="Português (Brasil)"
          >
            PT-BR
          </button>
        </div>

        <div class="theme-switch">
          <button
            type="button"
            class="theme-switch__btn"
            data-theme-toggle
            aria-pressed="true"
            aria-label="Dark theme"
            data-aria-en="Dark theme"
            data-aria-pt="Tema escuro"
          >
            <svg class="theme-switch__icon theme-switch__icon--moon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z" />
            </svg>
            <svg class="theme-switch__icon theme-switch__icon--sun" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4-1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
            </svg>
          </button>
        </div>

        <button
          type="button"
          class="menu-toggle"
          data-menu-toggle
          aria-controls="site-menu"
          aria-expanded="false"
          aria-label="Menu"
          data-aria-en="Menu"
          data-aria-pt="Menu"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M4 7h16M4 12h16M4 17h16" />
          </svg>
        </button>
      </div>
      <script dangerouslySetInnerHTML={{ __html: NAV_MENU_SCRIPT }} />
      <script dangerouslySetInnerHTML={{ __html: HEADER_SCRIPT }} />
      <script dangerouslySetInnerHTML={{ __html: SEARCH_SHORTCUT_SCRIPT }} />
    </header>
  );
}

/** Mobile menu and theme label sync. `ui.js` owns the theme toggle and its storage. */
const HEADER_SCRIPT = `(function(){var header=document.querySelector('.site-header[data-context]');var toggle=header&&header.querySelector('[data-menu-toggle]');if(header&&toggle){var setOpen=function(open){header.dataset.navState=open?'open':'closed';toggle.setAttribute('aria-expanded',String(open));};setOpen(false);toggle.addEventListener('click',function(){setOpen(header.dataset.navState!=='open');});var menu=header.querySelector('#site-menu');if(menu)menu.addEventListener('click',function(event){var t=event.target;if(t&&t.closest&&t.closest('a'))setOpen(false);});document.addEventListener('keydown',function(event){if(event.key==='Escape'&&header.dataset.navState==='open'){setOpen(false);toggle.focus();}});}var themeButton=document.querySelector('[data-theme-toggle]');var themeColor=document.querySelector('meta[name="theme-color"]');function syncTheme(){var dark=document.documentElement.dataset.theme==='dark'||(document.documentElement.dataset.theme!=='light'&&!document.documentElement.dataset.theme&&matchMedia('(prefers-color-scheme: dark)').matches)||(document.documentElement.dataset.theme==='auto'&&matchMedia('(prefers-color-scheme: dark)').matches);if(themeButton)themeButton.setAttribute('aria-pressed',String(dark));if(themeColor)themeColor.setAttribute('content',getComputedStyle(document.body).backgroundColor);}syncTheme();new MutationObserver(syncTheme).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});})();`;
