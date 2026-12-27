import { describe, expect, it } from 'vitest';
import { uiManifest } from '@site-data/ui/manifest';
import { ASSET_BASE, UI_STYLESHEETS } from '@site-lib/ui-asset-paths';
import { createSite } from '../src/site.js';
import assetPage from '../src/pages/ui/assets/[...file].js';

/**
 * The docs describe the package of this repository (the manifest), and the pages load the package installed from npm.
 * A component missing from the installed one is documented on a page where it has no style.
 *
 * These are the components of the manifest that wait for the next release of `@tupik/ui`. The list is exact: a component
 * that goes missing for any other reason fails the test, and so does an entry that is already served. When the site
 * moves to the release that has them, empty it in the same change. Do not deploy the site while it has entries.
 */
const AWAITING_RELEASE: readonly string[] = [
  // Its behavior also needs `@tupik/ui/js/data`: serve it as data.js (lib/ui-assets.ts) and load it where ui.js is loaded.
  'data-table',
];
/** The part of a component already published that is waiting; the rest of it is served. */
const AWAITING_CLASSES: Readonly<Record<string, readonly string[]>> = {};

const app = createSite({ '/pages/ui/assets/[...file].tsx': assetPage }, {});
const text = async (path: string): Promise<string> => (await app.fetch(new Request(`http://localhost${path}`))).text();

const escapeRegExp = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Component id → classes of the manifest that `has` does not find. */
function missingBy(has: (name: string) => boolean): Readonly<Record<string, readonly string[]>> {
  return Object.fromEntries(
    uiManifest.components.flatMap((component) => {
      const missing = component.classes.map((cls) => cls.name).filter((name) => !has(name));
      return missing.length > 0 ? [[component.id, missing] as const] : [];
    }),
  );
}

describe('classes of the manifest in the CSS the site serves', () => {
  it('has a rule for every class in the stylesheets the pages load', async () => {
    expect(UI_STYLESHEETS[0]).toBe(`${ASSET_BASE}/ui.min.css`);
    const css = (await Promise.all(UI_STYLESHEETS.map(text))).join('\n');
    const missing = missingBy((name) => new RegExp(`\\.${escapeRegExp(name)}(?![\\w-])`).test(css));
    expect(Object.keys(missing).sort()).toEqual([...AWAITING_RELEASE]);
    for (const [id, classes] of Object.entries(AWAITING_CLASSES)) expect(missing[id], id).toEqual(classes);
  });

  it('lists the same classes in classes.txt', async () => {
    const listed = new Set((await text(`${ASSET_BASE}/classes.txt`)).split('\n'));
    const missing = missingBy((name) => listed.has(name));
    expect(Object.keys(missing).sort()).toEqual([...AWAITING_RELEASE]);
  });
});
