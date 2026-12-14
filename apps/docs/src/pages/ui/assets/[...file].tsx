import { definePage, notFound } from '@tupik/pages';
import * as s from '@tupik/schema/builders';
import { ASSET_BODIES, fileResponse } from '../../../lib/ui-assets.js';

const AssetProps = s.object({ file: s.string() });

/** `@tupik/ui*` package files under `/ui/assets/`: CSS, JS, the icon sprite and the class list. */
export default definePage({
  access: 'public',
  props: AssetProps,
  prerender: false,
  load: ({ params }) => fileResponse(ASSET_BODIES, params.file ?? '') ?? notFound(),
  component: () => null,
});
