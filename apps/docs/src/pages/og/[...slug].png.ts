import type { APIRoute, GetStaticPaths } from 'astro';
import { ogCards, ogImagePath, type OgCard } from '../../data/og';
import { renderOgImage } from '../../lib/og-image';

/** Uma imagem de compartilhamento por página, gerada no build em /og/<caminho>.png. */
export const getStaticPaths = (() =>
  ogCards.map((card) => ({
    params: { slug: ogImagePath(card.path).replace(/^\/og\/|\.png$/g, '') },
    props: { card },
  }))) satisfies GetStaticPaths;

export const GET: APIRoute<{ card: OgCard }> = async ({ props }) =>
  new Response(await renderOgImage(props.card), { headers: { 'Content-Type': 'image/png' } });
