import { definePage } from '@tupik/pages';
import { familyBenefits } from '@site-data/family';
import { l } from '@site-data/i18n';
import { SITE_DESCRIPTION, SITE_TITLE } from '@site-data/site';
import { BenefitCard } from '../components/landing/BenefitCard.js';
import { CtaBand } from '../components/landing/CtaBand.js';
import { FactStrip } from '../components/landing/FactStrip.js';
import { Hero } from '../components/landing/Hero.js';
import { ProductGrid } from '../components/landing/ProductGrid.js';
import { Section } from '../components/Section.js';
import { SectionHeader } from '../components/SectionHeader.js';
import { pageHead } from '../lib/head.js';

const BENEFITS_HEADING = {
  eyebrow: l('Why Tupik', 'Por que Tupik'),
  title: l(
    'Built for code written fast, by people and by AI.',
    'Feito para código escrito rápido, por pessoas e por IA.',
  ),
  lead: l(
    'The parts that usually depend on someone remembering are decided by the framework.',
    'O que normalmente depende de alguém lembrar fica decidido pelo framework.',
  ),
} as const;

function Landing() {
  return (
    <>
      <Hero />
      <FactStrip />
      <ProductGrid />
      <Section class="section section-muted" containerClass="container stack stack-xl">
        <SectionHeader center heading={BENEFITS_HEADING} />
        <div class="bento">
          {familyBenefits.map((item) => (
            <BenefitCard item={item} key={item.id} />
          ))}
        </div>
      </Section>
      <CtaBand />
    </>
  );
}

export default definePage({
  access: 'public',
  prerender: true,
  title: SITE_TITLE.en,
  head: pageHead({ title: SITE_TITLE, description: SITE_DESCRIPTION, path: '/' }),
  component: Landing,
});
