import { definePage, notFound } from '@tupik/pages';
import { z } from 'zod';
import { BLOCKS, fileResponse } from '../../../lib/ui-assets.js';

const BlockProps = z.object({ file: z.string() });

/** Block documents of `@tupik/ui-blocks` under `/ui/blocks/`. */
export default definePage({
  access: 'public',
  props: BlockProps,
  prerender: false,
  load: ({ params }) => fileResponse(BLOCKS, params.file ?? '') ?? notFound(),
  component: () => null,
});
