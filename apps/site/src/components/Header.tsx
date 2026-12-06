import { T } from './T.js';
import LangSwitch from '../islands/LangSwitch.js';

interface NavItem {
  readonly href: string;
  readonly en: string;
  readonly pt: string;
  readonly match: string;
}

const NAV: readonly NavItem[] = [
  { href: '/', en: 'Home', pt: 'Início', match: '/' },
  { href: '/docs/security/', en: 'Security', pt: 'Segurança', match: '/docs/' },
  { href: '/ui/docs/buttons/', en: 'UI', pt: 'UI', match: '/ui/' },
  { href: '/metrics/', en: 'Metrics', pt: 'Métricas', match: '/metrics/' },
];

export interface HeaderProps {
  readonly path: string;
}

export function Header({ path }: HeaderProps) {
  return (
    <header class="site-header">
      <div class="site-header__inner">
        <a class="brand" href="/" aria-label="Tupik">
          <span aria-hidden="true">▲</span> tupik<span class="brand__cursor">_</span>
        </a>
        <nav class="site-nav" aria-label="Main" data-aria-en="Main" data-aria-pt="Principal">
          {NAV.map((item) => {
            const current = item.match === '/' ? path === '/' : path.startsWith(item.match);
            return (
              <a key={item.href} href={item.href} aria-current={current ? 'page' : undefined}>
                <T en={item.en} pt={item.pt} />
              </a>
            );
          })}
        </nav>
        <LangSwitch />
      </div>
    </header>
  );
}
