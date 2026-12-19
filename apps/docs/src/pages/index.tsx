import { definePage } from '@tupik/pages';
import { products } from '@site-data/family';
import { homeExample, showcasePoints } from '@site-data/framework';
import {
  benefitHeading,
  buildRows,
  clientExample,
  clientShowcase,
  ecosystem,
  ecosystemHeading,
  ecosystemMore,
  faqHeading,
  faqs,
  homeBenefits,
  homeCta,
  homeFacts,
  homeHero,
  homeRuntimes,
  migrationHeading,
  migrationMore,
  migrationPaths,
  productHeading,
  proof,
  routeShowcase,
  startHeading,
  startMore,
  startSteps,
} from '@site-data/home';
import { l } from '@site-data/i18n';
import { SITE_DESCRIPTION, SITE_TITLE } from '@site-data/site';
import { pageHead } from '../lib/head.js';
import { homeJsonLd } from '../lib/structured-data.js';
import { BenefitBento } from '../components/landing/BenefitBento.js';
import { BuildProof } from '../components/landing/BuildProof.js';
import { CatalogGrid } from '../components/landing/CatalogGrid.js';
import { CodeShowcase } from '../components/landing/CodeShowcase.js';
import { CtaBand } from '../components/landing/CtaBand.js';
import { FactStrip } from '../components/landing/FactStrip.js';
import { FaqList } from '../components/landing/FaqList.js';
import { HeroMascot } from '../components/landing/HeroMascot.js';
import { HeroScene } from '../components/landing/HeroScene.js';
import { LandingHero } from '../components/landing/LandingHero.js';
import { ProductCards } from '../components/landing/ProductCards.js';
import { RuntimeStrip } from '../components/landing/RuntimeStrip.js';
import { StartSteps } from '../components/landing/StartSteps.js';

/**
 * Home: o que é o Tupik, onde roda, os números, os três produtos, por que escolher, o código, o ecossistema,
 * como começar, a prova medida, a migração, as perguntas e a chamada final. Todo texto e número vem de data/home.ts.
 */
function Home() {
  return (
    <div class="home-main">
      <LandingHero
        layout="split"
        pill={homeHero.pill}
        title={homeHero.title}
        accent={homeHero.accent}
        lead={homeHero.lead}
        note={homeHero.note}
        primary={homeHero.primary}
        secondary={homeHero.secondary}
        install={homeHero.install}
        links={homeHero.links}
      >
        <HeroMascot />
        <HeroScene />
      </LandingHero>
      <RuntimeStrip label={l('One app, every runtime', 'Um app, todo runtime')} runtimes={homeRuntimes} />
      <FactStrip facts={homeFacts} label={l('Tupik in numbers', 'O Tupik em números')} id="numbers" />
      <ProductCards heading={productHeading} products={products} id="products" />
      <BenefitBento heading={benefitHeading} items={homeBenefits} id="why" muted />
      <CodeShowcase
        heading={routeShowcase.heading}
        points={showcasePoints}
        code={homeExample}
        label="server.ts"
        more={routeShowcase.more}
        id="code"
      />
      <CodeShowcase
        heading={clientShowcase.heading}
        points={clientShowcase.points}
        code={clientExample}
        label="client.ts"
        more={clientShowcase.more}
        id="client"
        muted
        reverse
      />
      <CatalogGrid heading={ecosystemHeading} items={ecosystem} more={ecosystemMore} id="ecosystem" />
      <StartSteps heading={startHeading} steps={startSteps} more={startMore} id="start" />
      <BuildProof
        heading={proof.heading}
        caption={proof.caption}
        columns={proof.columns}
        rows={buildRows}
        condition={proof.condition}
        more={proof.more}
        id="proof"
      />
      <CatalogGrid heading={migrationHeading} items={migrationPaths} more={migrationMore} id="migration" muted />
      <FaqList heading={faqHeading} items={faqs} id="faq" />
      <CtaBand title={homeCta.title} lead={homeCta.lead} primary={homeCta.primary} secondary={homeCta.secondary} />
    </div>
  );
}

export default definePage({
  access: 'public',
  prerender: true,
  title: SITE_TITLE.en,
  head: pageHead({ title: SITE_TITLE, description: SITE_DESCRIPTION, path: '/', jsonLd: homeJsonLd(faqs) }),
  component: Home,
});
