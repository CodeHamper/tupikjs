import type { Faq } from '@site-data/home';
import { NPM_ORG_URL, REPO_URL, SITE_URL, VERSION, absoluteUrl, canonicalUrl } from '@site-data/site';

/**
 * Dados estruturados (schema.org) em JSON-LD. Só afirmam o que a página mostra: nome, endereço, versão publicada,
 * licença e repositório. Sem nota, avaliação ou preço inventado (o preço é zero porque a licença é MIT).
 */

const ORGANIZATION_ID = `${SITE_URL}/#organization`;
const WEBSITE_ID = `${SITE_URL}/#website`;
const LICENSE_URL = `${REPO_URL}/blob/main/LICENSE`;
const LANGUAGES = ['en', 'pt-BR'] as const;

type Node = Readonly<Record<string, unknown>>;

/** Seções com página própria: os degraus possíveis da trilha de navegação. */
const BREADCRUMB_PARENTS: Readonly<Record<string, string>> = {
  '/docs/': 'Documentation',
  '/docs/middleware/': 'Middleware',
  '/docs/ui-native/': 'Tupik UI for React Native',
  '/packages/': 'Packages',
  '/ui/': 'Tupik UI',
};

export const isGuide = (path: string) => (path.startsWith('/docs/') && path !== '/docs/') || path.startsWith('/ui/docs/');

/** Caminhos acima de `path` que existem como página: `/docs/middleware/cors/` → `/docs/`, `/docs/middleware/`. */
function parentsOf(path: string): readonly string[] {
  const segments = path.split('/').filter(Boolean);
  const parents: string[] = [];
  for (let depth = 1; depth < segments.length; depth += 1) {
    const candidate = `/${segments.slice(0, depth).join('/')}/`;
    if (BREADCRUMB_PARENTS[candidate] !== undefined) parents.push(candidate);
  }
  return parents;
}

function breadcrumb(path: string, title: string): Node | undefined {
  if (path === '/') return undefined;
  const steps = [
    { name: 'Tupik', url: canonicalUrl('/') },
    ...parentsOf(path).map((parent) => ({ name: BREADCRUMB_PARENTS[parent] ?? parent, url: canonicalUrl(parent) })),
    { name: title, url: canonicalUrl(path) },
  ];
  return {
    '@type': 'BreadcrumbList',
    '@id': `${canonicalUrl(path)}#breadcrumb`,
    itemListElement: steps.map((step, index) => ({ '@type': 'ListItem', position: index + 1, name: step.name, item: step.url })),
  };
}

export interface PageDataInput {
  readonly path: string;
  readonly title: string;
  readonly description: string;
  readonly image: string;
}

/** O grafo de toda página: a própria página (guia ou página comum) ligada ao site, mais a trilha de navegação. */
export function pageJsonLd({ path, title, description, image }: PageDataInput): Node {
  const url = canonicalUrl(path);
  const trail = breadcrumb(path, title);
  const page: Node = {
    '@type': isGuide(path) ? 'TechArticle' : 'WebPage',
    '@id': `${url}#page`,
    url,
    name: title,
    ...(isGuide(path) ? { headline: title } : {}),
    description,
    inLanguage: LANGUAGES,
    isPartOf: { '@id': WEBSITE_ID },
    publisher: { '@id': ORGANIZATION_ID },
    primaryImageOfPage: { '@type': 'ImageObject', url: image },
    ...(trail ? { breadcrumb: { '@id': trail['@id'] } } : {}),
  };
  return { '@context': 'https://schema.org', '@graph': trail ? [page, trail] : [page] };
}

const organization: Node = {
  '@type': 'Organization',
  '@id': ORGANIZATION_ID,
  name: 'Tupik',
  url: canonicalUrl('/'),
  logo: absoluteUrl('/mascot-tupi.svg'),
  sameAs: [REPO_URL, NPM_ORG_URL],
};

const website: Node = {
  '@type': 'WebSite',
  '@id': WEBSITE_ID,
  name: 'Tupik',
  url: canonicalUrl('/'),
  inLanguage: LANGUAGES,
  publisher: { '@id': ORGANIZATION_ID },
};

export interface SoftwareInput {
  readonly path: string;
  readonly name: string;
  readonly description: string;
  /** Versão publicada; ausente antes da primeira. */
  readonly version?: string;
  /** Onde roda, como o schema.org pede em `operatingSystem` / `runtimePlatform`. */
  readonly runtime?: string;
}

/** Um produto ou pacote como software de código aberto: versão publicada, licença, repositório e preço zero. */
export function softwareJsonLd({ path, name, description, version, runtime }: SoftwareInput): Node {
  return {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    '@id': `${canonicalUrl(path)}#software`,
    name,
    description,
    url: canonicalUrl(path),
    applicationCategory: 'DeveloperApplication',
    ...(runtime ? { operatingSystem: runtime } : {}),
    ...(version ? { softwareVersion: version } : {}),
    license: LICENSE_URL,
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    codeRepository: REPO_URL,
    programmingLanguage: 'TypeScript',
    publisher: { '@id': ORGANIZATION_ID },
  };
}

/** Home: quem publica, o site, o framework como software e as perguntas respondidas na página. */
export function homeJsonLd(faqs: readonly Faq[]): readonly Node[] {
  return [
    { '@context': 'https://schema.org', '@graph': [organization, website] },
    softwareJsonLd({
      path: '/',
      name: 'Tupik',
      description:
        'Open-source TypeScript web framework: typed APIs with access rules in the route, static and server-rendered sites, and a CSS design system.',
      version: VERSION,
      runtime: 'Node.js, Bun, Deno, Cloudflare Workers, Fastly Compute',
    }),
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      '@id': `${canonicalUrl('/')}#faq`,
      mainEntity: faqs.map((faq) => ({
        '@type': 'Question',
        name: faq.question.en,
        acceptedAnswer: { '@type': 'Answer', text: faq.answer.en },
      })),
    },
  ];
}
