import { definePage } from '@tupik/pages';
import { l } from '@site-data/i18n';
import {
  examples,
  homeExample,
  measured,
  packages as frameworkPackages,
  pillars,
  runtimes,
  showcasePoints,
  stages,
} from '@site-data/framework';
import { REPO_URL, VERSION } from '@site-data/site';
import { MEASURED } from '@site-data/tupik-measurements';
import { pageHead } from '../../lib/head.js';
import { softwareJsonLd } from '../../lib/structured-data.js';
import { BenefitBento } from '../../components/landing/BenefitBento.js';
import { CatalogGrid } from '../../components/landing/CatalogGrid.js';
import { CodeShowcase } from '../../components/landing/CodeShowcase.js';
import { CtaBand } from '../../components/landing/CtaBand.js';
import { FactStrip } from '../../components/landing/FactStrip.js';
import { LandingHero } from '../../components/landing/LandingHero.js';
import { RadixHero } from '../../components/landing/RadixHero.js';
import { StepFlow } from '../../components/landing/StepFlow.js';

const TITLE = l(
  'Tupik framework: TypeScript APIs that are secure by construction',
  'Tupik framework: APIs TypeScript seguras por construção',
);
const DESCRIPTION = l(
  'A TypeScript web framework where access is required, personal data has a class and audit, fuzz and lint run in CI. Node.js, Bun and Cloudflare Workers.',
  'Um framework web TypeScript em que o acesso é obrigatório, dado pessoal tem classe e auditoria, fuzz e lint rodam no CI. Node.js, Bun e Cloudflare Workers.',
);

function Framework() {
  return (
    <>
      <LandingHero
        layout="split"
        pill={{
          badge: l('npm', 'npm'),
          label: l(`Tupik ${VERSION} is published`, `Tupik ${VERSION} publicado`),
          href: '/docs/quickstart/',
        }}
        title={l('Secure by construction.', 'Seguro por construção.')}
        accent={l('Even when AI writes the code.', 'Mesmo com código escrito por IA.')}
        lead={l(
          'The rules that code generators forget are part of the route. Access is required, personal data has a class, and audit, fuzz and lint run in CI. The same app runs on Node.js, Bun and Cloudflare Workers.',
          'As regras que geradores de código esquecem fazem parte da rota. O acesso é obrigatório, os dados pessoais têm uma classe, e auditoria, fuzz e lint rodam no CI. O mesmo app roda em Node.js, Bun e Cloudflare Workers.',
        )}
        primary={{ label: l('Get started', 'Começar'), href: '/docs/quickstart/' }}
        secondary={{ label: l('Security model', 'Modelo de segurança'), href: '/docs/security/' }}
        install="pnpm add @tupik/core @tupik/node"
        note={l(
          `Version ${VERSION} is on npm. To install with npm: npm install @tupik/core @tupik/node.`,
          `A versão ${VERSION} está no npm. Para instalar com npm: npm install @tupik/core @tupik/node.`,
        )}
      >
        <RadixHero />
      </LandingHero>

      <FactStrip
        id="benchmarks"
        label={l('Measured numbers', 'Números medidos')}
        facts={measured}
        more={{
          text: l(
            `Measured with Tupik ${MEASURED.version} on Node ${MEASURED.node} on ${MEASURED.date}. How we measure`,
            `Medido com o Tupik ${MEASURED.version} no Node ${MEASURED.node} em ${MEASURED.date}. Como medimos`,
          ),
          href: '/docs/performance/',
        }}
      />

      <BenefitBento
        id="security"
        heading={{
          eyebrow: l('Secure by construction', 'Seguro por construção'),
          title: l('The rules are part of the route.', 'As regras fazem parte da rota.'),
          lead: l(
            'The type checker, the startup and the CI catch what a code generator forgets.',
            'O type checker, a inicialização do app e o CI pegam o que um gerador de código esquece.',
          ),
        }}
        items={pillars}
      />

      <StepFlow
        id="contract"
        heading={{
          eyebrow: l('One request, four checks', 'Uma requisição, quatro checagens'),
          title: l('Your handler only sees input that passed.', 'O handler só vê a entrada que passou.'),
          lead: l('The engine runs the rules of the route in a fixed order.', 'O motor roda as regras da rota numa ordem fixa.'),
        }}
        steps={stages}
      />

      <CodeShowcase
        id="showcase"
        muted
        heading={{
          eyebrow: l('The rule is in the route', 'A regra está na rota'),
          title: l('Plain functions. Typed end to end.', 'Funções simples. Tipado de ponta a ponta.'),
          lead: l(
            'There are no decorators and no reflection. TypeScript inference does the typing, and the core has zero dependencies.',
            'Não há decorators nem reflexão. A tipagem vem da inferência do TypeScript, e o core não tem dependências.',
          ),
        }}
        points={showcasePoints}
        code={homeExample}
        label="notes.ts"
        more={{ label: l('Security model', 'Modelo de segurança'), href: '/docs/security/' }}
      />

      <CatalogGrid
        id="runtimes"
        heading={{
          eyebrow: l('Runtimes', 'Runtimes'),
          title: l('One fetch handler, six runtimes.', 'Um handler fetch, seis runtimes.'),
          lead: l(
            `The app exposes a single \`fetch(request)\`. All ${runtimes.length} runtimes are verified by a real smoke test.`,
            `O app expõe um único \`fetch(request)\`. Todos os ${runtimes.length} runtimes são verificados por um smoke test real.`,
          ),
        }}
        items={runtimes}
        more={[
          { label: l('Node.js guide', 'Guia do Node.js'), href: '/docs/node/' },
          { label: l('Edge and Bun guide', 'Guia de edge e Bun'), href: '/docs/edge-bun/' },
        ]}
      />

      <CatalogGrid
        id="packages"
        muted
        heading={{
          eyebrow: l('Packages', 'Pacotes'),
          title: l('Install only what you use.', 'Instale só o que usar.'),
          lead: l(
            `${frameworkPackages.length} packages, one version line, all MIT and native ESM, published on npm as ${VERSION}.`,
            `${frameworkPackages.length} pacotes, uma linha de versão, todos MIT e ESM nativo, publicados no npm como ${VERSION}.`,
          ),
        }}
        items={frameworkPackages}
        more={[{ label: l('API reference', 'Referência da API'), href: '/docs/api/' }]}
      />

      <CatalogGrid
        id="examples"
        heading={{
          eyebrow: l('Examples', 'Exemplos'),
          title: l('Start from an app that already runs.', 'Comece de um app que já roda.'),
        }}
        items={examples}
        more={[
          { label: l('All examples', 'Todos os exemplos'), href: '/docs/examples/' },
          { label: l('Source code on GitHub', 'Código no GitHub'), href: REPO_URL },
        ]}
      />

      <CtaBand
        title={l('Ship the next API with the rules already in place.', 'Entregue a próxima API com as regras já no lugar.')}
        lead={l(
          'Scaffold a project with AGENTS.md and llms.txt, so your agent follows them too.',
          'Gere um projeto com AGENTS.md e llms.txt, para o seu agente seguir as regras também.',
        )}
        primary={{ label: l('Start building', 'Começar a construir'), href: '/docs/quickstart/' }}
        secondary={{ label: l('Read the docs', 'Ler a documentação'), href: '/docs/' }}
      />
    </>
  );
}

export default definePage({
  access: 'public',
  prerender: true,
  title: TITLE.en,
  head: pageHead({
    title: TITLE,
    description: DESCRIPTION,
    path: '/framework/',
    jsonLd: softwareJsonLd({
      path: '/framework/',
      name: 'Tupik framework',
      description: DESCRIPTION.en,
      version: VERSION,
      runtime: 'Node.js, Bun, Deno, Cloudflare Workers, Fastly Compute',
    }),
  }),
  component: Framework,
});
