import { definePage } from '@tupik/pages';
import { familyBenefits, familyFacts, familyHero, layers, products } from '@site-data/family';
import { l } from '@site-data/i18n';
import { REPO_URL, SITE_DESCRIPTION, SITE_TITLE } from '@site-data/site';
import { pageHead } from '../lib/head.js';
import { BenefitBento } from '../components/landing/BenefitBento.js';
import { CtaBand } from '../components/landing/CtaBand.js';
import { FactStrip } from '../components/landing/FactStrip.js';
import { LandingHero } from '../components/landing/LandingHero.js';
import { LayerStack } from '../components/landing/LayerStack.js';
import { ProductCards } from '../components/landing/ProductCards.js';

const PRODUCT_HEADING = {
  eyebrow: l('The family', 'A família'),
  title: l('Three tools, one set of rules.', 'Três ferramentas, um conjunto de regras.'),
  lead: l(
    'Each one works alone. Together they cover a web app from the API to the screen.',
    'Cada uma funciona sozinha. Juntas, cobrem um app web da API à tela.',
  ),
};

const BENEFIT_HEADING = {
  eyebrow: l('Why Tupik', 'Por que Tupik'),
  title: l('Built for code written fast, by people and by AI.', 'Feito para código escrito rápido, por pessoas e por IA.'),
  lead: l(
    'The parts that usually depend on someone remembering are decided by the framework.',
    'O que normalmente depende de alguém lembrar fica decidido pelo framework.',
  ),
};

function Home() {
  return (
    <>
      <LandingHero
        pill={familyHero.pill}
        title={familyHero.title}
        accent={familyHero.accent}
        lead={familyHero.lead}
        primary={{ label: l('Choose where to start', 'Escolha por onde começar'), href: '#products' }}
        secondary={{ label: l('Read the docs', 'Ler a documentação'), href: '/docs/' }}
        install="npm create tupik@latest"
      >
        <LayerStack layers={layers} />
      </LandingHero>
      <FactStrip facts={familyFacts} label={l('Facts', 'Números')} />
      <ProductCards heading={PRODUCT_HEADING} products={products} id="products" />
      <BenefitBento heading={BENEFIT_HEADING} items={familyBenefits} muted />
      <CtaBand
        title={l('Start with one. Add the others when you need them.', 'Comece com um. Some os outros quando precisar.')}
        lead={l(
          'A new project comes with the rules, the tests and the files your agent reads.',
          'Um projeto novo já vem com as regras, os testes e os arquivos que o seu agente lê.',
        )}
        primary={{ label: l('Create a project', 'Criar um projeto'), href: '/docs/quickstart/' }}
        secondary={{ label: l('See it on GitHub', 'Ver no GitHub'), href: REPO_URL }}
      />
    </>
  );
}

export default definePage({
  access: 'public',
  prerender: true,
  title: SITE_TITLE.en,
  head: pageHead({ title: SITE_TITLE, description: SITE_DESCRIPTION, path: '/' }),
  component: Home,
});
