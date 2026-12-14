import { definePage, notFound } from '@tupik/pages';
import * as s from '@tupik/schema/builders';
import { BLOCKS, fileResponse } from '../../../lib/ui-assets.js';

const BlockProps = s.object({ file: s.string() });

/** Block documents of `@tupik/ui-blocks` under `/ui/blocks/`. */
export default definePage({
  access: 'public',
  props: BlockProps,
  prerender: false,
  load: ({ params }) => fileResponse(BLOCKS, params.file ?? '') ?? notFound(),
  component: () => null,
});
