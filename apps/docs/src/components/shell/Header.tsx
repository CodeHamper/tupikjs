import { Fragment } from 'preact';
import { T } from './T.js';
import { Mascot } from './Mascot.js';
import DocsSearch from '../../islands/search-docs.js';
import { REPO_URL, VERSION } from '@site-data/site';
import { UI_VERSION } from '@site-data/ui';
import { l, type Localized } from '@site-data/i18n';
import type { NavKey } from '@site-data/nav';

export interface HeaderProps {
  readonly context?: 'docs' | 'showcase';
  readonly current?: NavKey;
  readonly path?: string;
}

interface NavLink {
  readonly href: string;
  readonly key: NavKey;
  readonly label: Localized;
  readonly group: 'product' | 'site';
}

const GITHUB: NavLink = { href: REPO_URL, key: 'github', label: l('GitHub', 'GitHub'), group: 'site' };

const DOCS_LINKS: readonly NavLink[] = [
  { href: '/framework/', key: 'framework', label: l('Framework', 'Framework'), group: 'product' },
  { href: '/pages/', key: 'pages', label: l('Pages', 'Pages'), group: 'product' },
  { href: '/ui/', key: 'ui', label: l('UI', 'UI'), group: 'product' },
  { href: '/docs/', key: 'docs', label: l('Docs', 'Docs'), group: 'site' },
  { href: '/metrics/', key: 'metrics', label: l('Metrics', 'Métricas'), group: 'site' },
  GITHUB,
];

const SHOWCASE_LINKS: readonly NavLink[] = [
  { href: '/ui/docs/getting-started/', key: 'docs', label: l('Docs', 'Docs'), group: 'product' },
  { href: '/ui/docs/buttons/', key: 'components', label: l('Components', 'Componentes'), group: 'product' },
  { href: '/ui/docs/motion/', key: 'motion', label: l('Motion', 'Animação'), group: 'product' },
  { href: '/ui/docs/charts/', key: 'charts', label: l('Charts', 'Gráficos'), group: 'product' },
  { href: '/ui/docs/blocks/', key: 'blocks', label: l('Blocks', 'Blocos'), group: 'product' },
  { href: '/framework/', key: 'framework', label: l('Framework', 'Framework'), group: 'site' },
  { href: '/pages/', key: 'pages', label: l('Pages', 'Pages'), group: 'site' },
  GITHUB,
];

const GROUPS = ['product', 'site'] as const;

const DOCS_PATH_KEYS: readonly { readonly prefix: string; readonly key: NavKey }[] = [
  { prefix: '/framework', key: 'framework' },
  { prefix: '/pages', key: 'pages' },
  { prefix: '/ui', key: 'ui' },
  { prefix: '/docs', key: 'docs' },
  { prefix: '/metrics', key: 'metrics' },
];

const SHOWCASE_PATH_KEYS: readonly { readonly prefix: string; readonly key: NavKey }[] = [
  { prefix: '/ui/docs/buttons', key: 'components' },
  { prefix: '/ui/docs/motion', key: 'motion' },
  { prefix: '/ui/docs/charts', key: 'charts' },
  { prefix: '/ui/docs/blocks', key: 'blocks' },
  { prefix: '/ui/docs', key: 'docs' },
  { prefix: '/framework', key: 'framework' },
  { prefix: '/pages', key: 'pages' },
];

function activeFromPath(path: string | undefined, showcase: boolean): NavKey | undefined {
  if (path === undefined) return undefined;
  const keys = showcase ? SHOWCASE_PATH_KEYS : DOCS_PATH_KEYS;
  if (!showcase && path === '/') return 'home';
  return keys.find((entry) => path.startsWith(entry.prefix))?.key;
}

export function Header({ context = 'docs', current, path }: HeaderProps) {
  const showcase = context === 'showcase';
  const links = showcase ? SHOWCASE_LINKS : DOCS_LINKS;
  const active = current ?? activeFromPath(path, showcase);
  return (
    <header class="site-header" data-context={context}>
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
            {GROUPS.map((group, index) => {
              const groupLinks = links.filter((link) => link.group === group);
              return (
                <Fragment key={group}>
                  {index > 0 && <span class="site-nav__divider" aria-hidden="true" />}
                  {groupLinks.map((link) => (
                    <a href={link.href} aria-current={active === link.key ? 'page' : undefined} key={link.key}>
                      <T en={link.label.en} pt={link.label.pt} />
                    </a>
                  ))}
                </Fragment>
              );
            })}
          </nav>
          <DocsSearch />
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
      <script dangerouslySetInnerHTML={{ __html: HEADER_SCRIPT }} />
    </header>
  );
}

/** Mobile menu and theme label sync. `ui.js` owns the theme toggle and its storage. */
const HEADER_SCRIPT = `(function(){var header=document.querySelector('.site-header[data-context]');var toggle=header&&header.querySelector('[data-menu-toggle]');if(header&&toggle){var setOpen=function(open){header.dataset.navState=open?'open':'closed';toggle.setAttribute('aria-expanded',String(open));};setOpen(false);toggle.addEventListener('click',function(){setOpen(header.dataset.navState!=='open');});var menu=header.querySelector('#site-menu');if(menu)menu.addEventListener('click',function(event){var t=event.target;if(t&&t.closest&&t.closest('a'))setOpen(false);});document.addEventListener('keydown',function(event){if(event.key==='Escape'&&header.dataset.navState==='open'){setOpen(false);toggle.focus();}});}var themeButton=document.querySelector('[data-theme-toggle]');var themeColor=document.querySelector('meta[name="theme-color"]');function syncTheme(){var dark=document.documentElement.dataset.theme==='dark'||(document.documentElement.dataset.theme!=='light'&&!document.documentElement.dataset.theme&&matchMedia('(prefers-color-scheme: dark)').matches)||(document.documentElement.dataset.theme==='auto'&&matchMedia('(prefers-color-scheme: dark)').matches);if(themeButton)themeButton.setAttribute('aria-pressed',String(dark));if(themeColor)themeColor.setAttribute('content',getComputedStyle(document.body).backgroundColor);}syncTheme();new MutationObserver(syncTheme).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});})();`;
