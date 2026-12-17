import { definePage } from '@tupik/pages';
import * as s from '@tupik/schema/builders';
import { docsLlmsTxt } from '../../lib/doc-markdown.js';

/** llmstxt.org index of the documentation: every page as its Markdown twin, generated from the docs entries. */
export default definePage({
  access: 'public',
  props: s.object({}),
  prerender: false,
  load: () => new Response(docsLlmsTxt(), { headers: { 'content-type': 'text/plain; charset=utf-8' } }),
  component: () => null,
});
