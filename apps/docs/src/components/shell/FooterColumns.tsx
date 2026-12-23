import { footerDocs } from '@site-data/docs';
import { NPM_ORG_URL, RELEASES_URL, REPO_URL, VERSION } from '@site-data/site';
import { AGENT_LINKS, LEARN_LINKS, LinkList, PROJECT_LINKS } from './FooterLinks.js';
import { Mascot } from './Mascot.js';
import { T } from './T.js';

export interface FooterColumnProps {
  readonly showcase: boolean;
}

const GUIDE_COLUMNS = (() => {
  const midpoint = Math.ceil(footerDocs.length / 2);
  return [footerDocs.slice(0, midpoint), footerDocs.slice(midpoint)];
})();

export function FooterBrand({ showcase }: FooterColumnProps) {
  return (
    <div class="site-footer__brand">
      <p class="site-footer__eyebrow">
        <Mascot size="sm" />
        <span>
          <T en="End of the route" pt="Fim da rota" />
        </span>
      </p>
      <a
        class="site-footer__mark"
        href={showcase ? '/ui/' : '/'}
        aria-label={showcase ? 'Tupik UI home' : 'Tupik home'}
        data-aria-en={showcase ? 'Tupik UI home' : 'Tupik home'}
        data-aria-pt={showcase ? 'Tupik UI, página inicial' : 'Tupik, página inicial'}
      >
        <span>tupik</span>
        <span class="site-footer__underscore" aria-hidden="true">_</span>
        {showcase && <span class="brand__suffix">ui</span>}
      </a>
      <p class="site-footer__lede">
        {showcase ? (
          <T
            en="Tokens, components, motion and charts for plain HTML. Part of the Tupik framework."
            pt="Tokens, componentes, animação e gráficos para HTML puro. Parte do framework Tupik."
          />
        ) : (
          <T
            en="A TypeScript web framework built around one contract. Routes are typed, inputs are validated, and the same app runs on every runtime."
            pt="Um framework web TypeScript construído em torno de um único contrato. As rotas são tipadas, as entradas são validadas, e o mesmo app roda em todo runtime."
          />
        )}
      </p>
      <div class="site-footer__actions">
        {showcase ? (
          <>
            <a class="site-footer__cta" href="/ui/docs/getting-started/">
              <T en="Start building" pt="Comece agora" />
            </a>
            <a class="site-footer__quiet" href="/">
              <T en="Tupik framework" pt="Framework Tupik" />
            </a>
          </>
        ) : (
          <>
            <a class="site-footer__cta" href="/docs/quickstart/">
              <T en="Start building" pt="Comece agora" />
            </a>
            <a class="site-footer__quiet" href="/docs/">
              <T en="Browse the guides" pt="Ver os guias" />
            </a>
          </>
        )}
      </div>
      <p class="site-footer__meta">
        {showcase ? (
          <>
            <strong>@tupik/ui</strong>{' '}
            <T en="tokens · components · motion · charts" pt="tokens · componentes · animação · gráficos" />
          </>
        ) : (
          <>
            <strong>@tupik/core</strong>{' '}
            <T en="zero dependencies · no node:* · no decorators" pt="zero dependências · sem node:* · sem decorators" />
          </>
        )}
      </p>
    </div>
  );
}

export function FooterGuides({ showcase }: FooterColumnProps) {
  if (showcase) {
    return (
      <nav class="site-footer__guides" aria-label="Learn" data-aria-en="Learn" data-aria-pt="Aprender">
        <p class="site-footer__label">
          <T en="Learn" pt="Aprender" />
        </p>
        <LinkList links={LEARN_LINKS} />
      </nav>
    );
  }
  return (
    <nav class="site-footer__guides" aria-label="Guides" data-aria-en="Guides" data-aria-pt="Guias">
      <p class="site-footer__label">docs/</p>
      <div class="site-footer__guide-columns">
        {GUIDE_COLUMNS.map((column, index) => (
          <ul key={index}>
            {column.map((doc) => (
              <li key={doc.slug}>
                <a href={`/docs/${doc.slug}/`}>
                  <T en={doc.title.en} pt={doc.title.pt} />
                </a>
              </li>
            ))}
          </ul>
        ))}
      </div>
      <a class="site-footer__all" href="/docs/">
        <T en="All guides" pt="Todos os guias" />
        <span aria-hidden="true">→</span>
      </a>
    </nav>
  );
}

export function FooterProject({ showcase }: FooterColumnProps) {
  if (showcase) {
    return (
      <div class="site-footer__project">
        <p class="site-footer__label">
          <T en="For agents" pt="Para agentes" />
        </p>
        <LinkList links={AGENT_LINKS} />
      </div>
    );
  }
  return (
    <nav class="site-footer__project" aria-label="Project" data-aria-en="Project" data-aria-pt="Projeto">
      <p class="site-footer__label">
        <T en="project/" pt="projeto/" />
      </p>
      <LinkList links={PROJECT_LINKS} />
      <ul class="site-footer__external">
        <li>
          <a href={REPO_URL}>GitHub</a>{' '}
          <span class="site-footer__note">
            <T en="source code" pt="código-fonte" />
          </span>
        </li>
        <li>
          <a href={NPM_ORG_URL}>npm</a>{' '}
          <span class="site-footer__note">
            <T en="every package" pt="todos os pacotes" />
          </span>
        </li>
        <li>
          <a href={RELEASES_URL}>
            <T en="Releases" pt="Versões" />
          </a>
        </li>
      </ul>
      <p class="site-footer__status">
        <span class="site-footer__status-dot" aria-hidden="true" />
        <T en="Stable on npm" pt="Estável no npm" />
        <span class="site-footer__version">v{VERSION}</span>
      </p>
    </nav>
  );
}
