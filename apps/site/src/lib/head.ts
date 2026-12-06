import type { PageHead } from '@tupik/pages';
import { LANG_QUERY_PARAM, LANG_STORAGE_KEY } from '@site-data/i18n';
import type { Localized } from '@site-data/i18n';
import { OG_SIZE, ogImagePath } from '@site-data/og';
import { absoluteUrl, canonicalUrl } from '@site-data/site';

export interface PageHeadInput {
  readonly title: Localized;
  readonly description: Localized;
  /** Canonical path, with a trailing slash (for example `/docs/security/`). */
  readonly path: string;
}

const THEME_COLOR = '#060b14';
const SITE_NAME = 'Tupik';

const LANG_SCRIPT = `(function(){var key=${JSON.stringify(LANG_STORAGE_KEY)};var param=${JSON.stringify(LANG_QUERY_PARAM)};var root=document.documentElement;function normalize(value){var v=String(value||'').toLowerCase();if(v==='pt'||v==='pt-br'||v==='pt_br')return 'pt-BR';if(v==='en'||v==='en-us')return 'en';return null}function store(lang){try{window.localStorage.setItem(key,lang)}catch(error){}}function syncDom(lang){var pt=lang==='pt-BR';var labelled=document.querySelectorAll('[data-aria-en]');for(var i=0;i<labelled.length;i+=1){var el=labelled[i];el.setAttribute('aria-label',el.getAttribute(pt?'data-aria-pt':'data-aria-en')||'');if(el.getAttribute('data-title-en')!==null){el.title=el.getAttribute(pt?'data-title-pt':'data-title-en')||''}}var buttons=document.querySelectorAll('[data-set-lang]');for(var j=0;j<buttons.length;j+=1){buttons[j].setAttribute('aria-pressed',buttons[j].getAttribute('data-set-lang')===lang?'true':'false')}var meta=document.querySelector('meta[name="description"]');var description=root.getAttribute(pt?'data-description-pt':'data-description-en');if(meta&&description)meta.setAttribute('content',description)}function apply(lang){root.setAttribute('lang',lang);root.setAttribute('data-lang',lang);var title=root.getAttribute(lang==='pt-BR'?'data-title-pt':'data-title-en');if(title)document.title=title;if(document.readyState!=='loading')syncDom(lang)}var initial=null;try{initial=normalize(new URLSearchParams(window.location.search).get(param))}catch(error){initial=null}if(initial){store(initial)}else{try{initial=normalize(window.localStorage.getItem(key))}catch(error){initial=null}}apply(initial||'en');window.tupikSetLang=function(value){var lang=normalize(value)||'en';store(lang);apply(lang);try{var url=new URL(window.location.href);if(lang==='en')url.searchParams.delete(param);else url.searchParams.set(param,lang);window.history.replaceState(null,'',url.pathname+url.search+url.hash)}catch(error){}return lang};document.addEventListener('DOMContentLoaded',function(){syncDom(root.getAttribute('data-lang')||'en');document.addEventListener('click',function(event){var target=event.target;var button=target&&target.closest?target.closest('[data-set-lang]'):null;if(button)window.tupikSetLang(button.getAttribute('data-set-lang'))})})})();`;

const THEME_SCRIPT = `try{var saved=localStorage.getItem('tupik-theme');if(saved==='light'||saved==='dark'||saved==='auto')document.documentElement.dataset.theme=saved}catch(e){}`;

/** Global `<html>` attributes applied to every page. */
export const GLOBAL_HTML_ATTRS: Readonly<Record<string, string>> = {
  'data-lang': 'en',
  'data-theme': 'dark',
  'data-brand': 'signal',
};

/** Global head: favicon, font preload, shared meta and the before-paint language/theme scripts. */
export const GLOBAL_HEAD: PageHead = {
  meta: [
    { name: 'theme-color', content: THEME_COLOR },
    { name: 'color-scheme', content: 'light dark' },
    { name: 'robots', content: 'index,follow' },
  ],
  links: [
    { rel: 'preload', href: '/fonts/archivo-latin.woff2', as: 'font', type: 'font/woff2', crossorigin: 'anonymous' },
    { rel: 'preload', href: '/fonts/ibm-plex-mono-latin.woff2', as: 'font', type: 'font/woff2', crossorigin: 'anonymous' },
    { rel: 'icon', href: '/mascot-tupi.svg', type: 'image/svg+xml' },
  ],
  scripts: [{ inline: LANG_SCRIPT }, { inline: THEME_SCRIPT }],
};

/** Per-page head: canonical, hreflang, Open Graph, Twitter and the bilingual data attributes. */
export function pageHead({ title, description, path }: PageHeadInput): PageHead {
  const canonical = canonicalUrl(path);
  const image = absoluteUrl(ogImagePath(path));
  return {
    description: description.en,
    canonical,
    alternates: [
      { hreflang: 'en', href: canonical },
      { hreflang: 'pt-BR', href: `${canonical}?${LANG_QUERY_PARAM}=pt-BR` },
      { hreflang: 'x-default', href: canonical },
    ],
    meta: [
      { property: 'og:type', content: 'website' },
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
  };
}
