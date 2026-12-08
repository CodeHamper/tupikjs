import { REPO_URL } from '@site-data/site';
import { UI_VERSION } from '@site-data/ui';
import { FooterBuiltWith } from './FooterBuiltWith.js';
import { FooterBrand, FooterGuides, FooterProject } from './FooterColumns.js';
import { FooterPackages } from './FooterPackages.js';
import { T } from './T.js';

export interface FooterProps {
  readonly context?: 'docs' | 'showcase';
}

/** Site footer: brand, packages, guide links, project links and the origin bar. */
export function Footer({ context = 'docs' }: FooterProps) {
  const showcase = context === 'showcase';
  return (
    <footer class="site-footer" data-context={context}>
      <div class="site-footer__route" aria-hidden="true">
        <svg viewBox="0 0 1200 88" preserveAspectRatio="none" focusable="false" aria-hidden="true">
          <path d="M0 78h708c24 0 38-9 52-28 13-18 28-28 50-28h390" />
        </svg>
        <span class="site-footer__node" />
      </div>

      <div class="site-footer__inner">
        <FooterBrand showcase={showcase} />
        <FooterPackages />
        <FooterGuides showcase={showcase} />
        <FooterProject showcase={showcase} />
      </div>

      <div class="site-footer__bar">
        <p class="site-footer__origin">
          <span class="site-footer__bolt" aria-hidden="true">ϟ</span>{' '}
          <strong>
            <T en="made in Brazil" pt="feito no Brasil" />
          </strong>{' '}
          <span class="site-footer__origin-note">
            <T en="· Tupã (thunder, in Tupi-Guarani) + quick." pt="· Tupã (trovão, em Tupi-Guarani) + quick." />
          </span>
        </p>
        <FooterBuiltWith />
        {showcase ? (
          <p class="site-footer__legal">
            Tupik UI {UI_VERSION} · <T en="MIT license" pt="Licença MIT" /> · <a href="/">tupik.org</a> ·{' '}
            <a href={REPO_URL}>GitHub</a>
          </p>
        ) : (
          <p class="site-footer__legal">MIT · tupik.org</p>
        )}
      </div>
    </footer>
  );
}
