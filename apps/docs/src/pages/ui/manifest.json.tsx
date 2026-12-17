import { definePage } from '@tupik/pages';
import * as s from '@tupik/schema/builders';
import { uiManifestJson } from '@site-data/ui/manifest';

/** The manifest of `@tupik/ui` (tokens, components and links): the JSON the package ships as `@tupik/ui/manifest`. */
export default definePage({
  access: 'public',
  props: s.object({}),
  prerender: false,
  load: () => new Response(uiManifestJson, { headers: { 'content-type': 'application/json; charset=utf-8' } }),
  component: () => null,
});
