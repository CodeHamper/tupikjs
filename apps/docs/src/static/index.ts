import { paths as extras } from './extras.js';
import { paths as examplesMedia } from './examples-media.js';
import { paths as frameworkDocs } from './framework-docs.js';
import { paths as guides } from './guides.js';
import { paths as landing } from './landing.js';
import { paths as middleware } from './middleware.js';
import { paths as siteAssets } from './site-assets.js';
import { paths as ui } from './ui.js';
import { paths as uiAssets } from './ui-assets.js';

const GROUPS = [landing, guides, frameworkDocs, middleware, ui, uiAssets, siteAssets, examplesMedia, extras] as const;

/** Every static route the site currently generates, without duplicates. */
export function staticPaths(): readonly string[] {
  return [...new Set(GROUPS.flatMap((group) => group()))];
}
