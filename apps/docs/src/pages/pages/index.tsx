import { definePage } from '@tupik/pages';
import { l } from '@site-data/i18n';
import { isUnreleased, versionOf } from '@site-data/packages';
import {
  EXAMPLE_URL,
  deployTargets,
  islandPoints,
  pageFeatures,
  pageStages,
  routeRows,
} from '@site-data/pages-home';
import { islandSnippet, userPage } from '@site-data/content/pages-snippets';
import { pageHead } from '../../lib/head.js';
import { softwareJsonLd } from '../../lib/structured-data.js';
import { BenefitBento } from '../../components/landing/BenefitBento.js';
import { CatalogGrid } from '../../components/landing/CatalogGrid.js';
import { CodeShowcase } from '../../components/landing/CodeShowcase.js';
import { CtaBand } from '../../components/landing/CtaBand.js';
import { LandingHero } from '../../components/landing/LandingHero.js';
import { PropsCut } from '../../components/landing/PropsCut.js';
import { StepFlow } from '../../components/landing/StepFlow.js';
import { T } from '../../components/shell/T.js';

const TITLE = l(
  'Tupik Pages: static sites, islands and server pages in TypeScript',
  'Tupik Pages: sites estáticos, ilhas e páginas no servidor em TypeScript',
);
const DESCRIPTION = l(
  'Tupik Pages builds static sites and server-rendered Preact pages with islands, content collections and Markdown. Every page declares who may open it.',
  'O Tupik Pages gera sites estáticos e páginas Preact no servidor com ilhas, content collections e Markdown. Toda página declara quem pode abri-la.',
);

const preview = isUnreleased('@tupik/pages');
const note = preview
  ? l(
      'Preview: not on npm yet. The API is in the repository and may still change before the first release.',
      'Prévia: ainda não está no npm. A API está no repositório e ainda pode mudar antes da primeira versão.',
    )
  : undefined;

function PagesHome() {
  return (
    <div class="pages-home">
      <LandingHero
        layout="split"
        pill={{
          badge: preview ? l('Preview', 'Prévia') : l('New', 'Novo'),
          label: preview
            ? l('@tupik/pages', '@tupik/pages')
            : l(`@tupik/pages ${versionOf('@tupik/pages')} is on npm`, `@tupik/pages ${versionOf('@tupik/pages')} no npm`),
          href: '/docs/pages/',
        }}
        title={l('Pages that answer to the route.', 'Páginas que respondem à rota.')}
        accent={l('Secrets never reach the HTML.', 'Segredos nunca chegam ao HTML.')}
        lead={l(
          'Server-rendered Preact with islands, built on Tupik routes. Every page declares who may see it, and what the loader returns is trimmed to the props you declared before anything is rendered.',
          'Preact renderizado no servidor, com ilhas, sobre rotas Tupik. Cada página declara quem pode vê-la, e o que o loader devolve é reduzido às props declaradas antes de qualquer renderização.',
        )}
        primary={{ label: l('Read the guide', 'Ler o guia'), href: '/docs/pages/' }}
        secondary={{ label: l('See the example app', 'Ver o app de exemplo'), href: EXAMPLE_URL }}
        install="npm install @tupik/pages @tupik/core preact"
        {...(note ? { note } : {})}
      >
        <PropsCut />
      </LandingHero>

      <StepFlow
        id="flow"
        heading={{
          eyebrow: l('One page, four steps', 'Uma página, quatro etapas'),
          title: l('A page is a route. It gets the same checks.', 'Uma página é uma rota. Passa pelas mesmas checagens.'),
          lead: l(
            'A page is a `GET` route, so it goes through the same engine as the rest of your API, in a fixed order.',
            'Uma página é uma rota `GET`, então passa pelo mesmo motor do resto da sua API, numa ordem fixa.',
          ),
        }}
        steps={pageStages}
      />

      <CodeShowcase
        muted
        heading={{
          eyebrow: l('A page is one file', 'Uma página é um arquivo'),
          title: l('Access, props, loader and view, together.', 'Acesso, props, loader e tela, juntos.'),
          lead: l(
            'Mark a field `secret` with `classify` and it is removed before rendering. In development it throws an error instead.',
            'Marque um campo como `secret` com `classify` e ele sai antes de renderizar. No dev, ele lança um erro.',
          ),
        }}
        code={userPage}
        label="src/pages/users/[id].tsx"
      >
        <div class="table-wrap" data-motion="fade-up">
          <table class="table table-sm landing-routes" data-page-routes>
            <caption class="visually-hidden">
              <T en="From file to route" pt="Do arquivo à rota" />
            </caption>
            <thead>
              <tr>
                <th>
                  <T en="File" pt="Arquivo" />
                </th>
                <th>
                  <T en="Route" pt="Rota" />
                </th>
              </tr>
            </thead>
            <tbody>
              {routeRows.map((row) => (
                <tr data-page-route key={row.file}>
                  <td>
                    <code>{row.file}</code>
                  </td>
                  <td>
                    <T en={row.route.en} pt={row.route.pt} code />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CodeShowcase>

      <CodeShowcase
        reverse
        heading={{
          eyebrow: l('Islands', 'Ilhas'),
          title: l('JavaScript only where it renders.', 'JavaScript só onde aparece.'),
        }}
        points={islandPoints}
        code={islandSnippet}
        label="src/islands/Counter.tsx"
      />

      <BenefitBento
        id="built-in"
        muted
        heading={{
          eyebrow: l('Built in', 'Já vem junto'),
          title: l('The rest of a site, with the same rules.', 'O resto de um site, com as mesmas regras.'),
        }}
        items={pageFeatures}
      />

      <CatalogGrid
        id="deploy"
        heading={{
          eyebrow: l('Deploy', 'Deploy'),
          title: l('One Vite plugin, two targets.', 'Um plugin do Vite, dois destinos.'),
          lead: l(
            'The plugin builds the client and then the server. The same pages run on Node.js or on Cloudflare Workers.',
            'O plugin gera o cliente e depois o servidor. As mesmas páginas rodam no Node.js ou no Cloudflare Workers.',
          ),
        }}
        items={deployTargets}
        more={[
          { label: l('Read the full guide', 'Ler o guia completo'), href: '/docs/pages/' },
          { label: l('examples/pages-preact on GitHub', 'examples/pages-preact no GitHub'), href: EXAMPLE_URL },
        ]}
      />

      <CtaBand
        title={l('Pages and API, one set of rules.', 'Páginas e API, um conjunto de regras.')}
        lead={l(
          'Start from a template with a landing, a blog, docs or a dashboard, styled with Tupik UI.',
          'Comece por um template com landing page, blog, docs ou painel, com o visual do Tupik UI.',
        )}
        primary={{ label: l('Read the guide', 'Ler o guia'), href: '/docs/pages/' }}
        secondary={{ label: l('See the example app', 'Ver o app de exemplo'), href: EXAMPLE_URL }}
      />
    </div>
  );
}

export default definePage({
  access: 'public',
  prerender: true,
  title: TITLE.en,
  head: pageHead({
    title: TITLE,
    description: DESCRIPTION,
    path: '/pages/',
    jsonLd: softwareJsonLd({ path: '/pages/', name: 'Tupik Pages', description: DESCRIPTION.en, version: versionOf('@tupik/pages') }),
  }),
  component: PagesHome,
});
