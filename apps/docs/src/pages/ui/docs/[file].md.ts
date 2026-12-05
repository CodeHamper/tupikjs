import type { APIRoute, GetStaticPaths } from 'astro';
import { uiDocs } from '../../../data/ui';
import { uiPageMarkdown } from '../../../lib/ui-page-markdown';

/** /ui/docs/<slug>.md (inglês) e /ui/docs/<slug>.pt-BR.md: a página em Markdown para agentes. */
export const getStaticPaths = (() =>
  uiDocs.flatMap((page) => [
    { params: { file: page.slug }, props: { markdown: uiPageMarkdown(page, 'en') } },
    { params: { file: `${page.slug}.pt-BR` }, props: { markdown: uiPageMarkdown(page, 'pt-BR') } },
  ])) satisfies GetStaticPaths;

export const GET: APIRoute<{ markdown: string }> = ({ props }) =>
  new Response(props.markdown, { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
