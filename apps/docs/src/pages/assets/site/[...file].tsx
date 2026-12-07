import { definePage, notFound } from '@tupik/pages';
import { z } from 'zod';
import { stringParam } from '../../../lib/params.js';
import { SITE_CSS } from '../../../lib/site-assets.js';
import { fileResponse } from '../../../lib/ui-assets.js';

const SiteAssetProps = z.object({ file: z.string() });

/** Site stylesheets under `/assets/site/`, served as files instead of a global bundle. */
export default definePage({
  access: 'public',
  props: SiteAssetProps,
  prerender: false,
  load: (ctx) => fileResponse(SITE_CSS, stringParam(ctx, 'file')) ?? notFound(),
  component: () => null,
});
