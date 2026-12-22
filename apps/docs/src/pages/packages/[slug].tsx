import { classify } from '@tupik/core';
import { definePage, notFound } from '@tupik/pages';
import { z } from 'zod';
import { findPackageLanding, packageLandings, packagePath, type PackageLanding } from '@site-data/package-pages';
import { PackageLandingPage } from '../../components/packages/PackageLandingPage.js';
import { packageTitle } from '@site-data/package-pages/menu-text';
import { isUnreleased, versionOf } from '@site-data/packages';
import { pageHead } from '../../lib/head.js';
import { softwareJsonLd } from '../../lib/structured-data.js';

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
  title: (props) => packageTitle(props.landing.name).en,
  head: (props) =>
    pageHead({
      title: packageTitle(props.landing.name),
      description: props.landing.description,
      path: packagePath(props.landing.slug),
      jsonLd: softwareJsonLd({
        path: packagePath(props.landing.slug),
        name: props.landing.name,
        description: props.landing.description.en,
        ...(isUnreleased(props.landing.name) ? {} : { version: versionOf(props.landing.name) }),
      }),
    }),
  component: ({ landing }) => <PackageLandingPage landing={landing} />,
});
