import { createModule } from '@tupik/core';
import { llmsText, searchIndex } from './content/feeds.js';

/** Plain text and JSON answers. The static build writes the same paths (see `staticPaths` in `site.ts`). */
export const feeds = createModule()
  .get('/llms.txt', {
    access: 'public',
    handler: () => new Response(llmsText(), { headers: { 'content-type': 'text/plain; charset=utf-8' } }),
  })
  .get('/search.json', {
    access: 'public',
    handler: () => Response.json(searchIndex()),
  });
