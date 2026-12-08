import icons from '@tupik/ui-icons/json';
import { l } from '@site-data/i18n';
import { PACKAGES_PATH, type PackageDemo, type PackageLanding } from '@site-data/package-pages';
import { catalogGroupOf } from '@site-data/package-pages/catalog';
import { REPO_URL } from '@site-data/site';
import IconExplorer from '../../islands/icon-explorer.js';
import { BenefitBento } from '../landing/BenefitBento.js';
import { CatalogGrid } from '../landing/CatalogGrid.js';
import { CodeShowcase } from '../landing/CodeShowcase.js';
import { CtaBand } from '../landing/CtaBand.js';
import { FactStrip } from '../landing/FactStrip.js';
import { LandingHero } from '../landing/LandingHero.js';
import { Section } from '../Section.js';
import { SectionHeader } from '../SectionHeader.js';
import { ComparisonTable } from './ComparisonTable.js';

/** Demonstrações por tipo: cada pacote escolhe a sua no próprio arquivo de dados. */
const DEMOS: Readonly<Record<PackageDemo, () => preact.JSX.Element>> = {
  'icon-explorer': () => <IconExplorer icons={icons.map(({ name, category, tags }) => ({ name, category, tags }))} />,
};

/** Landing de marketing de um pacote: herói, números, demonstração, diferenciais, uso, comparação, pacotes do mesmo grupo e chamada final. */
export function PackageLandingPage({ landing }: { readonly landing: PackageLanding }) {
  const source = `${REPO_URL}/tree/main/packages/${landing.slug}`;
  const Demo = landing.demo ? DEMOS[landing.demo.kind] : undefined;
  const group = catalogGroupOf(landing.name);
  const related = group?.items.filter((item) => item.name !== landing.name) ?? [];
  return (
    <>
      <LandingHero
        pill={{ label: l(landing.name, landing.name), href: PACKAGES_PATH, badge: l('Package', 'Pacote') }}
        title={landing.title}
        accent={landing.accent}
        lead={landing.lead}
        primary={landing.docs}
        secondary={{ label: l('Source on GitHub', 'Código no GitHub'), href: source }}
        install={landing.install}
      />
      <FactStrip facts={landing.facts} label={l(`${landing.name} in numbers`, `${landing.name} em números`)} />
      {landing.demo && Demo && (
        <Section class="section" containerClass="container container-wide stack stack-xl" id="demo">
          <SectionHeader center heading={landing.demo.heading} />
          <Demo />
        </Section>
      )}
      <BenefitBento heading={landing.benefits.heading} items={landing.benefits.items} muted id="why" />
      <CodeShowcase
        heading={landing.showcase.heading}
        points={landing.showcase.points}
        code={landing.showcase.code}
        label={landing.showcase.label}
        more={landing.docs}
        id="usage"
      />
      {landing.comparison && <ComparisonTable comparison={landing.comparison} />}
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
      />
    </>
  );
}
