import { definePage } from '@tupik/pages';
import * as s from '@tupik/schema/builders';
import { uiLlmsTxt } from '@site-lib/ui-page-markdown';

/** llmstxt.org index for Tupik UI, generated from the same data as the docs pages. */
export default definePage({
  access: 'public',
  props: s.object({}),
  prerender: false,
  load: () => new Response(uiLlmsTxt(), { headers: { 'content-type': 'text/plain; charset=utf-8' } }),
  component: () => null,
});
