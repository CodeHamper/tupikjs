import type { GlobalHead, PageHead } from '@tupik/pages';
import { docSections, docs } from '@site-data/docs';
import { LANG_QUERY_PARAM, LANG_STORAGE_KEY } from '@site-data/i18n';
import type { Localized } from '@site-data/i18n';
import { OG_SIZE, ogImagePath } from '@site-data/og';
import { absoluteUrl, canonicalUrl } from '@site-data/site';
import { uiDocs, uiGroups } from '@site-data/ui';
import { scriptString } from './inline-script.js';
import { layoutOf, normalizePath } from './layout.js';
import { isGuide, pageJsonLd } from './structured-data.js';
import { SITE_CSS_BASE, siteCssHref } from './site-assets.js';
import { ASSET_BASE, UI_STYLESHEETS } from './ui-asset-paths.js';

export interface PageHeadInput {
  readonly title: Localized;
  readonly description: Localized;
  /** Canonical path, with a trailing slash (for example `/docs/security/`). */
  readonly path: string;
  /** Extra structured data for this page, after the page graph every page gets. */
  readonly jsonLd?: object | readonly object[];
  /** `false` for a page search engines must skip (the 404): no canonical, no hreflang, `noindex`. */
  readonly index?: boolean;
  /** Path of the Markdown twin of the page, announced as `<link rel="alternate" type="text/markdown">`. */
  readonly markdown?: string;
}

const THEME_COLOR = '#060b14';
const SITE_NAME = 'Tupik';

/** Keeps the social metadata in the language picked on the client: the head is rendered in English and this rewrites the visible and share fields. */
const LANG_SCRIPT = `(function(){var key=${scriptString(LANG_STORAGE_KEY)};var param=${scriptString(LANG_QUERY_PARAM)};var root=document.documentElement;function normalize(value){var v=String(value||'').toLowerCase();if(v==='pt'||v==='pt-br'||v==='pt_br')return 'pt-BR';if(v==='en'||v==='en-us')return 'en';return null}function store(lang){try{window.localStorage.setItem(key,lang)}catch(error){}}function setContent(selector,value){if(!value)return;var nodes=document.querySelectorAll(selector);for(var n=0;n<nodes.length;n+=1)nodes[n].setAttribute('content',value)}function syncDom(lang){var pt=lang==='pt-BR';var labelled=document.querySelectorAll('[data-aria-en]');for(var i=0;i<labelled.length;i+=1){var el=labelled[i];el.setAttribute('aria-label',el.getAttribute(pt?'data-aria-pt':'data-aria-en')||'');if(el.getAttribute('data-title-en')!==null){el.title=el.getAttribute(pt?'data-title-pt':'data-title-en')||''}}var buttons=document.querySelectorAll('[data-set-lang]');for(var j=0;j<buttons.length;j+=1){buttons[j].setAttribute('aria-pressed',buttons[j].getAttribute('data-set-lang')===lang?'true':'false')}var title=root.getAttribute(pt?'data-title-pt':'data-title-en');var description=root.getAttribute(pt?'data-description-pt':'data-description-en');var meta=document.querySelector('meta[name="description"]');if(meta&&description)meta.setAttribute('content',description);setContent('meta[property="og:title"]',title);setContent('meta[name="twitter:title"]',title);setContent('meta[property="og:image:alt"]',title);setContent('meta[name="twitter:image:alt"]',title);setContent('meta[property="og:description"]',description);setContent('meta[name="twitter:description"]',description);setContent('meta[property="og:locale"]',pt?'pt_BR':'en_US');setContent('meta[property="og:locale:alternate"]',pt?'en_US':'pt_BR')}function apply(lang){root.setAttribute('lang',lang);root.setAttribute('data-lang',lang);var title=root.getAttribute(lang==='pt-BR'?'data-title-pt':'data-title-en');if(title)document.title=title;if(document.readyState!=='loading')syncDom(lang)}var initial=null;try{initial=normalize(new URLSearchParams(window.location.search).get(param))}catch(error){initial=null}if(initial){store(initial)}else{try{initial=normalize(window.localStorage.getItem(key))}catch(error){initial=null}}apply(initial||'en');window.tupikSetLang=function(value){var lang=normalize(value)||'en';store(lang);apply(lang);try{var url=new URL(window.location.href);if(lang==='en')url.searchParams.delete(param);else url.searchParams.set(param,lang);window.history.replaceState(null,'',url.pathname+url.search+url.hash)}catch(error){}return lang};document.addEventListener('DOMContentLoaded',function(){syncDom(root.getAttribute('data-lang')||'en');document.addEventListener('click',function(event){var target=event.target;var button=target&&target.closest?target.closest('[data-set-lang]'):null;if(button)window.tupikSetLang(button.getAttribute('data-set-lang'))})})})();`;

const THEME_SCRIPT = `try{var saved=localStorage.getItem('tupik-theme');if(saved==='light'||saved==='dark'||saved==='auto')document.documentElement.dataset.theme=saved}catch(e){}`;
/** Global `<html>` attributes applied to every page. */
export const GLOBAL_HTML_ATTRS: Readonly<Record<string, string>> = {
  'data-lang': 'en',
  'data-theme': 'dark',
  'data-brand': 'signal',
};

/** Global head: favicon, font preload, shared meta and the before-paint language/theme scripts. */
export const GLOBAL_HEAD: GlobalHead = {
  meta: [
    { name: 'theme-color', content: THEME_COLOR },
    { name: 'color-scheme', content: 'light dark' },
  ],
  links: [
    { rel: 'preload', href: '/fonts/archivo-latin.woff2', as: 'font', type: 'font/woff2', crossorigin: 'anonymous' },
    { rel: 'preload', href: '/fonts/ibm-plex-mono-latin.woff2', as: 'font', type: 'font/woff2', crossorigin: 'anonymous' },
    { rel: 'icon', href: '/mascot-tupi.svg', type: 'image/svg+xml' },
  ],
  scripts: [{ inline: LANG_SCRIPT }, { inline: THEME_SCRIPT }],
};

/** `@tupik/ui` stylesheets loaded by every UI layout page. */
const UI_STYLES: readonly string[] = [
  ...UI_STYLESHEETS,
  `${SITE_CSS_BASE}/ui-site.css`,
  `${SITE_CSS_BASE}/family.css`,
];

/** The docs layout: package tokens plus the old `global.css` imports, split into files. */
const DOCS_STYLES: readonly string[] = [
  `${ASSET_BASE}/tokens.css`,
  `${SITE_CSS_BASE}/base.css`,
  `${SITE_CSS_BASE}/docs.css`,
  `${SITE_CSS_BASE}/metrics.css`,
];

const LANDING_STYLES: readonly string[] = [
  `${SITE_CSS_BASE}/landing.css`,
  `${SITE_CSS_BASE}/landing-fixes.css`,
];

/** Page CSS loaded on top of each layout. */
const PAGE_STYLES: Readonly<Record<string, readonly string[]>> = {
  '/': [...LANDING_STYLES, `${SITE_CSS_BASE}/hero-scene.css`, `${SITE_CSS_BASE}/home.css`],
  '/framework/': LANDING_STYLES,
  '/benchmarks/': [siteCssHref('benchmarks.css')],
  '/pages/': [...LANDING_STYLES, `${SITE_CSS_BASE}/pages-home.css`],
  '/examples/': [...LANDING_STYLES, `${SITE_CSS_BASE}/examples.css`, `${SITE_CSS_BASE}/examples-cards.css`],
  '/packages/create-tupik/': [
    ...LANDING_STYLES,
    `${SITE_CSS_BASE}/packages.css`,
    `${SITE_CSS_BASE}/examples.css`,
    `${SITE_CSS_BASE}/examples-cards.css`,
  ],
  '/ui/': [...LANDING_STYLES, `${SITE_CSS_BASE}/ui-home.css`],
  // The catalog reuses the brand chips of the UI home, so it loads that sheet before its own.
  '/ui/components/': [...LANDING_STYLES, `${SITE_CSS_BASE}/ui-home.css`, `${SITE_CSS_BASE}/ui-catalog.css`],
};

/** Page CSS for every page under a prefix (the package landings and their index). */
const PREFIX_STYLES: readonly (readonly [string, readonly string[]])[] = [
  ['/packages/', [...LANDING_STYLES, `${SITE_CSS_BASE}/packages.css`]],
];

function pageStylesOf(path: string): readonly string[] {
  return PAGE_STYLES[path] ?? PREFIX_STYLES.find(([prefix]) => path.startsWith(prefix))?.[1] ?? [];
}

/** Base stylesheets the root layout contributes for the layout that renders `path`. */
export function layoutStyles(path: string): readonly string[] {
  return layoutOf(path) === 'ui' ? UI_STYLES : DOCS_STYLES;
}

const extraJsonLd = (extra: object | readonly object[] | undefined): readonly object[] =>
  extra === undefined ? [] : Array.isArray(extra) ? (extra as readonly object[]) : [extra];

const DOC_SECTION_TITLE = new Map(docSections.map((section) => [section.id, section.title.en]));
const UI_GROUP_TITLE = new Map(uiGroups.map((group) => [group.id, group.title.en]));

/** `article:section` of a guide: the editorial section of `/docs/` or the group of `/ui/docs/`; undefined elsewhere. */
function articleSectionOf(path: string): string | undefined {
  if (path.startsWith('/ui/docs/')) {
    const doc = uiDocs.find((entry) => `/ui/docs/${entry.slug}/` === path);
    return (doc ? UI_GROUP_TITLE.get(doc.group) : undefined) ?? 'Tupik UI';
  }
  if (path.startsWith('/docs/') && path !== '/docs/') {
    const doc = docs.find((entry) => `/docs/${entry.slug}/` === path);
    return (doc ? DOC_SECTION_TITLE.get(doc.section) : undefined) ?? 'Documentation';
  }
  return undefined;
}

/** Head of a page kept out of search engines: the bilingual attributes and `noindex`, with no canonical. */
function hiddenHead({ title, description, path }: PageHeadInput): PageHead {
  const pageStyles = pageStylesOf(normalizePath(path));
  return {
    description: description.en,
    meta: [{ name: 'robots', content: 'noindex,follow' }],
    htmlAttrs: {
      'data-title-en': title.en,
      'data-title-pt': title.pt,
      'data-description-en': description.en,
      'data-description-pt': description.pt,
    },
    ...(pageStyles.length > 0 ? { styles: pageStyles } : {}),
  };
}

/** Per-page head: canonical, hreflang, Open Graph, Twitter, structured data and the bilingual data attributes. */
export function pageHead(input: PageHeadInput): PageHead {
  if (input.index === false) return hiddenHead(input);
  const { title, description, path, jsonLd, markdown } = input;
  const canonical = canonicalUrl(path);
  const pageStyles = pageStylesOf(normalizePath(path));
  const image = absoluteUrl(ogImagePath(path));
  const section = articleSectionOf(path);
  return {
    description: description.en,
    canonical,
    alternates: [
      { hreflang: 'en', href: canonical },
      { hreflang: 'pt-BR', href: `${canonical}?${LANG_QUERY_PARAM}=pt-BR` },
      { hreflang: 'x-default', href: canonical },
    ],
    jsonLd: [pageJsonLd({ path, title: title.en, description: description.en, image }), ...extraJsonLd(jsonLd)],
    meta: [
      { name: 'robots', content: 'index,follow,max-image-preview:large' },
      { property: 'og:type', content: isGuide(path) ? 'article' : 'website' },
      ...(section === undefined ? [] : [{ property: 'article:section', content: section }]),
      { property: 'og:site_name', content: SITE_NAME },
      { property: 'og:locale', content: 'en_US' },
      { property: 'og:locale:alternate', content: 'pt_BR' },
      { property: 'og:title', content: title.en },
      { property: 'og:description', content: description.en },
      { property: 'og:url', content: canonical },
      { property: 'og:image', content: image },
      { property: 'og:image:type', content: 'image/png' },
      { property: 'og:image:width', content: String(OG_SIZE.width) },
      { property: 'og:image:height', content: String(OG_SIZE.height) },
      { property: 'og:image:alt', content: title.en },
      { name: 'twitter:card', content: 'summary_large_image' },
      { name: 'twitter:title', content: title.en },
      { name: 'twitter:description', content: description.en },
      { name: 'twitter:image', content: image },
      { name: 'twitter:image:alt', content: title.en },
      { name: 'twitter:url', content: canonical },
    ],
    htmlAttrs: {
      'data-title-en': title.en,
      'data-title-pt': title.pt,
      'data-description-en': description.en,
      'data-description-pt': description.pt,
    },
    ...(pageStyles.length > 0 ? { styles: pageStyles } : {}),
    ...(markdown === undefined ? {} : { links: [{ rel: 'alternate', type: 'text/markdown', href: markdown }] }),
  };
}
