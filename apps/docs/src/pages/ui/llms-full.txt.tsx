import { definePage } from '@tupik/pages';
import { z } from 'zod';
import { uiLlmsFull } from '@site-lib/ui-page-markdown';

/** Every Tupik UI docs page in one Markdown file, generated at build time. */
export default definePage({
  access: 'public',
  props: z.object({}),
  prerender: false,
  load: () => new Response(uiLlmsFull(), { headers: { 'content-type': 'text/plain; charset=utf-8' } }),
  component: () => null,
});
