import { definePage } from '@tupik/pages';
import { l } from '@site-data/i18n';
import { PACKAGES_PATH, packageLandings, packagePath } from '@site-data/package-pages';
import { CatalogGrid } from '../../components/landing/CatalogGrid.js';
import { LandingHero } from '../../components/landing/LandingHero.js';
import { pageHead } from '../../lib/head.js';

const TITLE = l('Tupik packages', 'Pacotes Tupik');
const DESCRIPTION = l(
  'Every Tupik package with its own page: what it does, what sets it apart and how to start.',
  'Cada pacote Tupik com a própria página: o que faz, o que tem de diferente e como começar.',
);

function PackagesHome() {
  return (
    <>
      <LandingHero
        title={l('Pick the piece ', 'Escolha a peça ')}
        accent={l('you need.', 'que você precisa.')}
        lead={l(
          'Each package works on its own and installs from npm. Open one to see what it does better and how it looks in code.',
          'Cada pacote funciona sozinho e instala pelo npm. Abra um para ver o que ele faz melhor e como fica no código.',
        )}
        primary={{ label: l('See the packages', 'Ver os pacotes'), href: '#packages' }}
        secondary={{ label: l('Read the docs', 'Ler a documentação'), href: '/docs/' }}
        install="npm create tupik@latest"
      />
      <CatalogGrid
        id="packages"
        heading={{ eyebrow: l('Packages', 'Pacotes'), title: l('One page per package', 'Uma página por pacote') }}
        items={packageLandings.map((landing) => ({
          name: landing.name,
          text: landing.tagline,
          href: packagePath(landing.slug),
          code: landing.install,
        }))}
      />
    </>
  );
}

export default definePage({
  access: 'public',
  prerender: true,
  title: TITLE.en,
  head: pageHead({ title: TITLE, description: DESCRIPTION, path: PACKAGES_PATH }),
  component: PackagesHome,
});
