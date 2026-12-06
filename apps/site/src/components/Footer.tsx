import type { Localized } from '@site-data/i18n';
import { REPO_URL } from '@site-data/site';
import { T } from './T.js';

interface FooterLink {
  readonly href: string;
  readonly label: Localized;
}

const GUIDES: readonly FooterLink[] = [
  { href: '/docs/security/', label: { en: 'Security model', pt: 'Modelo de segurança' } },
  { href: '/ui/docs/buttons/', label: { en: 'Buttons', pt: 'Botões' } },
  { href: '/metrics/', label: { en: 'Metrics', pt: 'Métricas' } },
];

const PROJECT: readonly FooterLink[] = [
  { href: REPO_URL, label: { en: 'GitHub', pt: 'GitHub' } },
  { href: `${REPO_URL}/issues`, label: { en: 'Issues', pt: 'Problemas' } },
];

export function Footer() {
  return (
    <footer class="site-footer">
      <div class="site-footer__inner">
        <div class="site-footer__brand">
          <p class="site-footer__eyebrow">$ tupik --version</p>
          <a class="site-footer__mark" href="/">
            tupik<span class="site-footer__underscore">_</span>
          </a>
          <p class="site-footer__lede">
            <T
              en="A TypeScript family for web apps: the framework, Tupik Pages and Tupik UI. Use one, or all three."
              pt="Uma família TypeScript para apps web: o framework, o Tupik Pages e o Tupik UI. Use um, ou os três."
            />
          </p>
          <div class="site-footer__actions">
            <a class="site-footer__cta" href="/docs/security/">
              <T en="Read the docs" pt="Ler a documentação" />
            </a>
            <a class="site-footer__quiet" href={REPO_URL}>
              <T en="View on GitHub" pt="Ver no GitHub" />
            </a>
          </div>
          <p class="site-footer__meta">
            <T en="MIT licensed. Made in Brazil." pt="Licença MIT. Feito no Brasil." />
          </p>
        </div>
        <div class="site-footer__guides">
          <p class="site-footer__label">
            <T en="Pilot routes" pt="Rotas do piloto" />
          </p>
          <ul>
            {GUIDES.map((link) => (
              <li key={link.href}>
                <a href={link.href}>
                  <T en={link.label.en} pt={link.label.pt} />
                </a>
              </li>
            ))}
          </ul>
        </div>
        <div class="site-footer__project">
          <p class="site-footer__label">
            <T en="Project" pt="Projeto" />
          </p>
          <ul>
            {PROJECT.map((link) => (
              <li key={link.href}>
                <a href={link.href}>
                  <T en={link.label.en} pt={link.label.pt} />
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </footer>
  );
}
