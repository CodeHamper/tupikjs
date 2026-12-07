import { definePage, notFound } from '@tupik/pages';
import { z } from 'zod';
import { stringParam } from '../../../lib/params.js';
import { TEMPLATE_MEDIA } from '../../../lib/template-media.js';
import { fileResponse } from '../../../lib/ui-assets.js';

const TemplateImageProps = z.object({ file: z.string() });

/** Card images under `/examples/media/`, served as files from the repository at build time. */
export default definePage({
  access: 'public',
  props: TemplateImageProps,
  prerender: false,
  load: (ctx) => fileResponse(TEMPLATE_MEDIA, stringParam(ctx, 'file')) ?? notFound(),
  component: () => null,
});
