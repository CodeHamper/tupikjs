import { definePage } from '@tupik/pages';
import { l } from '@site-data/i18n';
import { PRODUCT_FAMILY_BY_GROUP } from '@site-data/families';
import { PACKAGES_PATH } from '@site-data/package-pages';
import { catalogGroups } from '@site-data/package-pages/catalog';
import { CatalogGrid } from '../../components/landing/CatalogGrid.js';
import { LandingHero } from '../../components/landing/LandingHero.js';
import { PackageGroupNav } from '../../components/packages/PackageGroupNav.js';
import { publicPackages } from '@site-data/packages';
import { pageHead } from '../../lib/head.js';

const TITLE = l(
  `Tupik packages: ${publicPackages.length} npm packages for TypeScript web apps`,
  `Pacotes Tupik: ${publicPackages.length} pacotes npm para apps web em TypeScript`,
);
const DESCRIPTION = l(
  'Every Tupik package with its own page: what it does, what sets it apart and how to start.',
  'Cada pacote Tupik com a própria página: o que faz, o que tem de diferente e como começar.',
);

function PackagesHome() {
  return (
    <div class="pkg-index">
      <LandingHero
        title={l('Pick the piece ', 'Escolha a peça ')}
        accent={l('you need.', 'que você precisa.')}
        lead={l(
          'Each package works on its own and installs from npm. Open one to see what it does better and how it looks in code.',
          'Cada pacote funciona sozinho e instala pelo npm. Abra um para ver o que ele faz melhor e como fica no código.',
        )}
        primary={{ label: l('See the packages', 'Ver os pacotes'), href: `#${catalogGroups[0]!.id}` }}
        secondary={{ label: l('Read the docs', 'Ler a documentação'), href: '/docs/' }}
        install="npm create tupik@latest"
      />
      <PackageGroupNav groups={catalogGroups} />
      {catalogGroups.map(({ id, title, href, items }, index) => (
        <div class="pkg-index__group" data-family={PRODUCT_FAMILY_BY_GROUP[id]} key={id}>
          <CatalogGrid
            id={id}
            muted={index % 2 === 1}
            heading={{ eyebrow: l('Packages', 'Pacotes'), title }}
            items={items}
            more={[{ label: l(`More about ${title.en}`, `Mais sobre ${title.pt}`), href }]}
          />
        </div>
      ))}
    </div>
  );
}

export default definePage({
  access: 'public',
  prerender: true,
  title: TITLE.en,
  head: pageHead({ title: TITLE, description: DESCRIPTION, path: PACKAGES_PATH }),
  component: PackagesHome,
});
