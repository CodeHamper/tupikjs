import { classify } from '@tupik/core';
import { definePage, notFound } from '@tupik/pages';
import { z } from 'zod';
import { l } from '@site-data/i18n';
import { findPackageLanding, packageLandings, packagePath, type PackageLanding } from '@site-data/package-pages';
import { PackageLandingPage } from '../../components/packages/PackageLandingPage.js';
import { pageHead } from '../../lib/head.js';

// zod stays here: z.custom (a typed guard over a data object) is outside the builders
const PackageProps = classify(
  z.object({
    landing: z.custom<PackageLanding>((value) => typeof value === 'object' && value !== null),
  }),
  {},
  { fields: ['landing'] },
);

/** Landing de marketing de um pacote publicado (dados em src/data/package-pages/). */
export default definePage({
  access: 'public',
  props: PackageProps,
  prerender: () => packageLandings.map(({ slug }) => ({ slug })),
  load: (ctx) => {
    const landing = findPackageLanding(ctx.params['slug'] ?? '');
    return landing ? { landing } : notFound();
  },
  title: (props) => `${props.landing.name} · Tupik`,
  head: (props) =>
    pageHead({
      title: l(`${props.landing.name} · Tupik`, `${props.landing.name} · Tupik`),
      description: props.landing.description,
      path: packagePath(props.landing.slug),
    }),
  component: ({ landing }) => <PackageLandingPage landing={landing} />,
});
