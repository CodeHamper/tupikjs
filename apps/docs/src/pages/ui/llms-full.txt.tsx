import { definePage } from '@tupik/pages';
import * as s from '@tupik/schema/builders';
import { uiLlmsFull } from '@site-lib/ui-page-markdown';

/** Every Tupik UI docs page in one Markdown file, generated at build time. */
export default definePage({
  access: 'public',
  props: s.object({}),
  prerender: false,
  load: () => new Response(uiLlmsFull(), { headers: { 'content-type': 'text/plain; charset=utf-8' } }),
  component: () => null,
});
