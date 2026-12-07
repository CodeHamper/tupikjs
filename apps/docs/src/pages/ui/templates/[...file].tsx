import { definePage, notFound } from '@tupik/pages';
import { z } from 'zod';
import { TEMPLATES, fileResponse } from '../../../lib/ui-assets.js';

const TemplateProps = z.object({ file: z.string() });

/** Template documents of `@tupik/ui-blocks` under `/ui/templates/`. */
export default definePage({
  access: 'public',
  props: TemplateProps,
  prerender: false,
  load: ({ params }) => fileResponse(TEMPLATES, params.file ?? '') ?? notFound(),
  component: () => null,
});
