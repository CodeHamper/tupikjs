import { definePage, notFound } from '@tupik/pages';
import * as s from '@tupik/schema/builders';
import { TEMPLATES, fileResponse } from '../../../lib/ui-assets.js';

const TemplateProps = s.object({ file: s.string() });

/** Template documents of `@tupik/ui-blocks` under `/ui/templates/`. */
export default definePage({
  access: 'public',
  props: TemplateProps,
  prerender: false,
  load: ({ params }) => fileResponse(TEMPLATES, params.file ?? '') ?? notFound(),
  component: () => null,
});
