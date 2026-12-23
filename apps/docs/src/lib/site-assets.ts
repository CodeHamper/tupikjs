import baseCss from '../styles/base.css?raw';
import docsCss from '../styles/docs.css?raw';
import metricsCss from '../styles/metrics.css?raw';
import benchmarksCss from '../styles/benchmarks.css?raw';
import landingCss from '../styles/landing.css?raw';
import pagesHomeCss from '../styles/pages-home.css?raw';
import examplesCardsCss from '../styles/examples-cards.css?raw';
import examplesCss from '../styles/examples.css?raw';
import packagesCss from '../styles/packages.css?raw';
import uiCatalogCss from '../styles/ui-catalog.css?raw';
import uiHomeCss from '../styles/ui-home.css?raw';
import uiSiteCss from '../styles/ui-site.css?raw';
import landingFixesCss from '../styles/landing-fixes.css?raw';
import familyCss from '../styles/family.css?raw';
import heroSceneCss from '../styles/hero-scene.css?raw';
import homeCss from '../styles/home.css?raw';
import type { AssetBody } from './ui-assets.js';

/** Where the site stylesheets are served from, next to the packages' `/ui/assets/*`. */
export const SITE_CSS_BASE = '/assets/site';

const CSS_TYPE = 'text/css; charset=utf-8';

function css(body: string): AssetBody {
  return { body, type: CSS_TYPE };
}

/** Site stylesheets served as files: the docs CSS and the per-page extras. */
export const SITE_CSS: Readonly<Record<string, AssetBody>> = {
  'base.css': css(baseCss),
  'docs.css': css(docsCss),
  'metrics.css': css(metricsCss),
  'benchmarks.css': css(benchmarksCss),
  'landing.css': css(landingCss),
  'pages-home.css': css(pagesHomeCss),
  'examples.css': css(examplesCss),
  'examples-cards.css': css(examplesCardsCss),
  'packages.css': css(packagesCss),
  'ui-home.css': css(uiHomeCss),
  'ui-catalog.css': css(uiCatalogCss),
  'ui-site.css': css(uiSiteCss),
  'landing-fixes.css': css(landingFixesCss),
  'family.css': css(familyCss),
  'hero-scene.css': css(heroSceneCss),
  'home.css': css(homeCss),
};

/** Short deterministic FNV-1a hex hash of a stylesheet body so deploys bust cached CSS URLs. */
function assetHash(body: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < body.length; i += 1) {
    hash ^= body.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

/** Public stylesheet URL with a content hash query string. */
export function siteCssHref(file: string): string {
  const entry = SITE_CSS[file];
  if (entry === undefined) throw new Error(`Unknown site stylesheet: ${file}`);
  return `${SITE_CSS_BASE}/${file}?v=${assetHash(String(entry.body))}`;
}

/** Every served site stylesheet path. */
export function siteCssPaths(): readonly string[] {
  return Object.keys(SITE_CSS).map((file) => `${SITE_CSS_BASE}/${file}`);
}
