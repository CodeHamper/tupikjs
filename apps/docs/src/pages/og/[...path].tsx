import { definePage, notFound } from '@tupik/pages';
import * as s from '@tupik/schema/builders';
import { ogCards, ogImagePath } from '@site-data/og';
import { renderOgImage } from '../../lib/og/render.js';

/** Share card by the PNG path the pages point at: `/og/index.png`, `/og/docs/router.png`, ... */
const CARDS = new Map(ogCards.map((card) => [ogImagePath(card.path), card]));

/** Every page of the site has a 1200x630 PNG, generated at build time from `staticPaths`. */
export default definePage({
  access: 'public',
  props: s.object({}),
  prerender: false,
  load: async (ctx) => {
    const card = CARDS.get(new URL(ctx.req.url).pathname);
    if (!card) return notFound();
    return new Response(await renderOgImage(card), { headers: { 'content-type': 'image/png' } });
  },
  component: () => null,
});
