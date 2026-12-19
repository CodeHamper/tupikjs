import { definePage } from '@tupik/pages';
import { l } from '@site-data/i18n';
import { uiMeta } from '@site-data/ui';
import { bento, bentoHeading, facts, hero, heroLinks } from '@site-data/ui/home';
import { versionOf } from '@site-data/packages';
import { pageHead } from '../../lib/head.js';
import { softwareJsonLd } from '../../lib/structured-data.js';
import { BenefitBento } from '../../components/landing/BenefitBento.js';
import { FactStrip } from '../../components/landing/FactStrip.js';
import { LandingHero } from '../../components/landing/LandingHero.js';
import { HomeAgents } from '../../components/landing/ui/HomeAgents.js';
import { HomeBrands } from '../../components/landing/ui/HomeBrands.js';
import { HomePillars } from '../../components/landing/ui/HomePillars.js';
import { HomeShowcase } from '../../components/landing/ui/HomeShowcase.js';
import { HomeTemplates } from '../../components/landing/ui/HomeTemplates.js';
import { ProductShot } from '../../components/landing/ui/ProductShot.js';

function UiHome() {
  return (
    <div class="ui-site ui-home">
      <LandingHero
        pill={hero.pill}
        title={hero.title}
        accent={hero.accent}
        lead={hero.lead}
        primary={hero.primary}
        secondary={hero.secondary}
        install={hero.install}
        links={heroLinks}
      >
        <ProductShot />
      </LandingHero>
      <FactStrip facts={facts} label={l('Facts', 'Números')} />
      <HomeShowcase />
      <BenefitBento heading={bentoHeading} items={bento} />
      <HomePillars />
      <HomeBrands />
      <HomeAgents />
      <HomeTemplates />
    </div>
  );
}

export default definePage({
  access: 'public',
  prerender: true,
  title: uiMeta.title.en,
  head: pageHead({
    title: uiMeta.title,
    description: uiMeta.description,
    path: '/ui/',
    jsonLd: softwareJsonLd({ path: '/ui/', name: 'Tupik UI', description: uiMeta.description.en, version: versionOf('@tupik/ui') }),
  }),
  component: UiHome,
});
