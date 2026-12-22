import icons from '@tupik/ui-icons/json';
import { l } from '@site-data/i18n';
import { PACKAGES_PATH, type PackageDemo, type PackageLanding } from '@site-data/package-pages';
import { catalogGroupOf } from '@site-data/package-pages/catalog';
import { isUnreleased } from '@site-data/packages';
import { REPO_URL } from '@site-data/site';
import BlocksDemo from '../../islands/blocks-demo.js';
import ChartsDemo from '../../islands/charts-demo.js';
import IconExplorer from '../../islands/icon-explorer.js';
import MotionDemo from '../../islands/motion-demo.js';
import { BenefitBento } from '../landing/BenefitBento.js';
import { CatalogGrid } from '../landing/CatalogGrid.js';
import { CodeShowcase } from '../landing/CodeShowcase.js';
import { CtaBand } from '../landing/CtaBand.js';
import { FactStrip } from '../landing/FactStrip.js';
import { LandingHero } from '../landing/LandingHero.js';
import { Section } from '../Section.js';
import { SectionHeader } from '../SectionHeader.js';
import { FaqList } from '../landing/FaqList.js';
import { AppScreens } from './AppScreens.js';
import { ComparisonTable } from './ComparisonTable.js';
import { HeroPhones } from './HeroPhones.js';
import { PackageEmblem } from './PackageEmblem.js';
import { PackageParts } from './PackageParts.js';
import { PackageStart } from './PackageStart.js';
import { TemplatesPreview } from './TemplatesPreview.js';

/** Demonstração de cada tipo: cada pacote escolhe a sua no próprio arquivo de dados. Cada ilha só carrega na página que a usa. */
function renderDemo(demo: PackageDemo): preact.JSX.Element {
  switch (demo.kind) {
    case 'icon-explorer':
      return <IconExplorer icons={icons.map(({ name, category, tags }) => ({ name, category, tags }))} />;
    case 'motion-effects':
      return <MotionDemo />;
    case 'blocks-preview':
      return <BlocksDemo blocks={demo.blocks} />;
    case 'charts-redraw':
      return <ChartsDemo />;
    case 'templates-preview':
      return <TemplatesPreview />;
    case 'app-screens':
      return <AppScreens image={demo.image} screens={demo.screens} source={demo.source} />;
  }
}

/** Aviso do herói enquanto o pacote está na 0.0.0: o comando de instalação só funciona depois da primeira versão. */
const PREVIEW_NOTE = l(
  'Preview: not on npm yet. The install command works from the first release.',
  'Prévia: ainda não está no npm. O comando de instalação funciona a partir da primeira versão.',
);

/** Landing de marketing de um pacote: herói, números, demonstração, diferenciais, uso, comparação, pacotes do mesmo grupo e chamada final. */
export function PackageLandingPage({ landing }: { readonly landing: PackageLanding }) {
  const source = `${REPO_URL}/tree/main/packages/${landing.slug}`;
  const group = catalogGroupOf(landing.name);
  const related = group?.items.filter((item) => item.name !== landing.name) ?? [];
  return (
    <div class="pkg-page">
      <LandingHero
        layout="split"
        pill={{ label: l(landing.name, landing.name), href: PACKAGES_PATH, badge: l('Package', 'Pacote') }}
        title={landing.title}
        accent={landing.accent}
        lead={landing.lead}
        primary={landing.docs}
        secondary={landing.secondary ?? { label: l('Source on GitHub', 'Código no GitHub'), href: source }}
        install={landing.install}
        {...(landing.links ? { links: landing.links } : {})}
        {...(isUnreleased(landing.name) ? { note: PREVIEW_NOTE } : {})}
      >
        {landing.heroScreens && landing.demo?.kind === 'app-screens' ? (
          <HeroPhones name={landing.name} image={landing.demo.image} screens={landing.demo.screens} shown={landing.heroScreens} />
        ) : (
          <PackageEmblem name={landing.name} icon={landing.icon} parts={landing.benefits.items.map((item) => item.icon)} />
        )}
      </LandingHero>
      <FactStrip facts={landing.facts} label={l(`${landing.name} in numbers`, `${landing.name} em números`)} />
      {landing.demo && (
        <Section class="section pkg-demo-section" containerClass="container container-wide stack stack-xl" id="demo">
          <SectionHeader center heading={landing.demo.heading} />
          {renderDemo(landing.demo)}
        </Section>
      )}
      {landing.parts && <PackageParts {...landing.parts} />}
      <BenefitBento heading={landing.benefits.heading} items={landing.benefits.items} muted={!landing.parts} id="why" />
      {landing.start && <PackageStart {...landing.start} />}
      {landing.showcase && (
        <CodeShowcase
          heading={landing.showcase.heading}
          points={landing.showcase.points}
          code={landing.showcase.code}
          label={landing.showcase.label}
          more={landing.docs}
          id="usage"
        />
      )}
      {landing.comparison && <ComparisonTable comparison={landing.comparison} muted={!landing.start} />}
      {landing.faq && <FaqList heading={landing.faq.heading} items={landing.faq.items} id="faq" />}
      {group && related.length > 0 && (
        <CatalogGrid
          id="related"
          muted={!landing.comparison}
          heading={{ eyebrow: l('Packages', 'Pacotes'), title: l(`More in ${group.title.en}`, `Mais em ${group.title.pt}`) }}
          items={related}
          more={[{ label: l(`About ${group.title.en}`, `Sobre ${group.title.pt}`), href: group.href }]}
        />
      )}
      <CtaBand
        title={landing.cta.title}
        lead={landing.cta.lead}
        primary={landing.docs}
        secondary={{ label: l('All packages', 'Todos os pacotes'), href: PACKAGES_PATH }}
        {...(landing.cta.links ? { links: landing.cta.links } : {})}
      />
    </div>
  );
}
