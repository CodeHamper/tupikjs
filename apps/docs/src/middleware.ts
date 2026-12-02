import { defineMiddleware } from 'astro:middleware';
import { markExternalLinks } from './lib/external-links';

/** Roda na geração de cada página: links externos saem com nova aba e aviso acessível. */
export const onRequest = defineMiddleware(async (_context, next) => {
  const response = await next();
  if (!response.headers.get('content-type')?.includes('text/html')) return response;
  return new Response(markExternalLinks(await response.text()), response);
});
