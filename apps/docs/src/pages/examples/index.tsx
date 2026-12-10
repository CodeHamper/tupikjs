import { definePage } from '@tupik/pages';
import { l } from '@site-data/i18n';
import { REPO_URL } from '@site-data/site';
import { templates } from '@site-data/templates';
import { DeployGuides } from '../../components/examples/DeployGuides.js';
import { TemplateCard } from '../../components/examples/TemplateCard.js';
import { TemplateSpotlight } from '../../components/examples/TemplateSpotlight.js';
import { CtaBand } from '../../components/landing/CtaBand.js';
import { LandingHero } from '../../components/landing/LandingHero.js';
import { Section } from '../../components/Section.js';
import { SectionHeader } from '../../components/SectionHeader.js';
import TemplateFilters from '../../islands/template-filters.js';
import { pageHead } from '../../lib/head.js';

const TITLE = l('Tupik templates: APIs, realtime, AI and sites', 'Templates Tupik: APIs, tempo real, IA e sites');
const DESCRIPTION = l(
  'Ready Tupik templates for APIs, realtime apps, MCP servers for AI and full sites, with the create command and the deploy targets each one supports.',
  'Templates Tupik prontos para APIs, apps em tempo real, servidores MCP para IA e sites completos, com o comando de criação e os destinos de deploy que cada um suporta.',
);

function TemplatesHome() {
  return (
    <>
      <LandingHero
        layout="split"
        pill={{
          badge: l('Marketplace', 'Vitrine'),
          label: l(`${templates.length} ready to deploy`, `${templates.length} prontos para deploy`),
          href: '#templates',
        }}
        title={l('Start from a working app.', 'Comece de um app funcionando.')}
        accent={l('Then make it yours.', 'Depois faça dele o seu.')}
        lead={l(
          `${templates.length} complete Tupik apps: APIs, realtime with SSE and WebSocket, an MCP server for AI tools, and sites with a landing, a blog, docs or a dashboard. Each one declares access, validates input and ships the deploy files for its targets.`,
          `${templates.length} apps Tupik completos: APIs, tempo real com SSE e WebSocket, um servidor MCP para ferramentas de IA, e sites com landing, blog, docs ou dashboard. Cada um declara acesso, valida entrada e traz os arquivos de deploy dos seus destinos.`,
        )}
        primary={{ label: l('Browse the templates', 'Ver os templates'), href: '#templates' }}
        secondary={{ label: l('Read the deploy guides', 'Ler os guias de deploy'), href: '#deploy' }}
        install="npm create tupik@latest"
      >
        <TemplateSpotlight items={templates} />
      </LandingHero>

      <Section id="templates" containerClass="container stack stack-xl">
        <SectionHeader
          heading={{
            eyebrow: l('Templates', 'Templates'),
            title: l('Pick the closest app, not a blank folder.', 'Escolha o app mais próximo, não uma pasta vazia.'),
            lead: l(
              'Filter by kind and runtime. Every card carries the exact create command, the code link and only the deploy targets the template really supports.',
              'Filtre por tipo e runtime. Todo card traz o comando de criação exato, o link do código e só os destinos de deploy que o template realmente suporta.',
            ),
          }}
        />
        <TemplateFilters total={templates.length} />
        <div class="template-grid" data-stagger="fade-up">
          {templates.map((template) => (
            <TemplateCard template={template} key={template.slug} />
          ))}
        </div>
      </Section>

      <DeployGuides />

      <CtaBand
        title={l('Read the quickstart. Then take one apart.', 'Leia o quickstart. Depois abra um deles.')}
        lead={l(
          'The quickstart covers the app, the routes and the checks. The repository has every template and example, plus the guides each one uses.',
          'O quickstart cobre o app, as rotas e as checagens. O repositório tem todos os templates e exemplos, além dos guias que cada um usa.',
        )}
        primary={{ label: l('Read the quickstart', 'Ler o quickstart'), href: '/docs/quickstart/' }}
        secondary={{ label: l('Open on GitHub', 'Abrir no GitHub'), href: REPO_URL }}
      />
    </>
  );
}

export default definePage({
  access: 'public',
  prerender: true,
  title: TITLE.en,
  head: pageHead({ title: TITLE, description: DESCRIPTION, path: '/examples/' }),
  component: TemplatesHome,
});
