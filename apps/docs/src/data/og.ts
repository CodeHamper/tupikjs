import { docSections, docs, docsIndexMeta } from './docs';
import { SITE_DESCRIPTION } from './site';

/** Tamanho da imagem de compartilhamento (Open Graph e Twitter summary_large_image). */
export const OG_SIZE = { width: 1200, height: 630 } as const;

/** Conteúdo de um card de compartilhamento: o mesmo caminho da página que o usa. */
export interface OgCard {
  /** Caminho da página (ex.: '/docs/router/'), igual ao `path` passado ao Layout. */
  path: string;
  /** Linha de terminal acima do título, no mesmo tom do eyebrow das páginas. */
  eyebrow: string;
  title: string;
  subtitle: string;
  /** Rótulo pequeno no rodapé do card (seção da documentação). */
  label: string;
}

/** Caminho do PNG gerado para uma página: '/' → '/og/index.png', '/docs/router/' → '/og/docs/router.png'. */
export function ogImagePath(path: string): string {
  const slug = path.replace(/^\/+|\/+$/g, '');
  return `/og/${slug === '' ? 'index' : slug}.png`;
}

const sectionTitle = new Map(docSections.map((section) => [section.id, section.title.en]));

/** Um card por página do site: home, índice de docs e cada guia de data/docs.ts. Imagem em inglês (idioma padrão). */
export const ogCards: readonly OgCard[] = [
  {
    path: '/',
    eyebrow: '$ npm install @tupik/core',
    title: 'Secure by construction. Even when AI writes the code.',
    subtitle: SITE_DESCRIPTION.en,
    label: 'TypeScript web framework',
  },
  {
    path: '/metrics/',
    eyebrow: '$ npm downloads',
    title: 'Downloads, measured by npm.',
    subtitle: 'Daily download counts for every public Tupik package, collected once a day and rebuilt into this page.',
    label: 'Metrics',
  },
  {
    path: '/docs/',
    eyebrow: '$ ls docs/',
    title: docsIndexMeta.title.en,
    subtitle: docsIndexMeta.description.en,
    label: 'Docs',
  },
  ...docs.map((page) => ({
    path: `/docs/${page.slug}/`,
    eyebrow: `$ cat docs/${page.slug}.md`,
    title: page.title.en,
    subtitle: page.description.en,
    label: `Docs · ${sectionTitle.get(page.section) ?? ''}`,
  })),
];
