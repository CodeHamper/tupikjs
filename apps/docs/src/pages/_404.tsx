import { definePage } from '@tupik/pages';
import { l } from '@site-data/i18n';
import { PACKAGES_PATH } from '@site-data/package-pages';
import { UI_CATALOG_PATH } from '@site-data/ui/catalog';
import { T } from '../components/shell/T.js';
import DocsSearch from '../islands/search-docs.js';
import { pageHead } from '../lib/head.js';

const LINKS = [
  { href: '/docs/', title: l('Documentation', 'Documentação'), text: l('Guides for the framework, from the first route to deploy.', 'Guias do framework, da primeira rota ao deploy.') },
  { href: '/ui/docs/getting-started/', title: l('Tupik UI docs', 'Docs do Tupik UI'), text: l('Tokens, components and patterns in plain HTML.', 'Tokens, componentes e padrões em HTML puro.') },
  { href: UI_CATALOG_PATH, title: l('Component catalog', 'Catálogo de componentes'), text: l('Every component live, with a filter.', 'Todos os componentes ao vivo, com filtro.') },
  { href: PACKAGES_PATH, title: l('Packages', 'Pacotes'), text: l('What each @tupik package does.', 'O que cada pacote @tupik faz.') },
] as const;

function NotFound() {
  return (
    <section class="container section not-found">
      <p class="eyebrow">404</p>
      <h1 class="display">
        <T en="Page not found" pt="Página não encontrada" />
      </h1>
      <p class="lead">
        <T
          en="This address does not exist, or the page has moved. Search for what you need or pick one of the paths below."
          pt="Este endereço não existe, ou a página mudou de lugar. Busque o que você precisa ou escolha um dos caminhos abaixo."
        />
      </p>
      <DocsSearch id="not-found-search" />
      <ul class="not-found__links">
        {LINKS.map((link) => (
          <li key={link.href}>
            <a href={link.href}>
              <T en={link.title.en} pt={link.title.pt} />
            </a>
            <p>
              <T en={link.text.en} pt={link.text.pt} />
            </p>
          </li>
        ))}
      </ul>
      <p>
        <a class="btn btn-primary" href="/">
          <T en="Back to home" pt="Voltar para a home" />
        </a>
      </p>
    </section>
  );
}

export default definePage({
  access: 'public',
  title: 'Page not found · Tupik',
  head: pageHead({
    title: l('Page not found · Tupik', 'Página não encontrada · Tupik'),
    description: l('This page does not exist.', 'Esta página não existe.'),
    path: '/404/',
    index: false,
  }),
  component: NotFound,
});
