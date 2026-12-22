import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { islandNameOf } from '@tupik/pages/client';
import { createSite } from '../src/site.js';

/**
 * The client looks an island up by the name of its file. A `data-island` with any other name stays static HTML, with
 * only a console warning: the search of the site was once dead on every page because of that.
 */
const SITE_DIR = fileURLToPath(new URL('..', import.meta.url));
const files = readdirSync(resolve(SITE_DIR, 'src/islands')).filter((file) => file.endsWith('.tsx'));
const names = new Set(files.map((file) => islandNameOf(`./islands/${file}`)));

const pages = Object.fromEntries(
  Object.entries(import.meta.glob('../src/pages/**/*.tsx', { eager: true })).map(([file, module]) => [
    file.replace('../src', ''),
    (module as { default: unknown }).default,
  ]),
);
const app = createSite(pages, {});

async function islandsOf(path: string): Promise<readonly string[]> {
  const html = await (await app.fetch(new Request(`http://localhost${path}`, { headers: { accept: 'text/html' } }))).text();
  return [...html.matchAll(/\sdata-island="([^"]*)"/g)].map((match) => match[1] ?? '');
}

/** Every HTML file of the build. */
function htmlFiles(dir: string): readonly string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = resolve(dir, entry.name);
    if (entry.isDirectory()) return htmlFiles(path);
    return entry.name.endsWith('.html') ? [path] : [];
  });
}

describe('islands', () => {
  it('registers each island under the name of its file', () => {
    expect(files.length).toBeGreaterThan(4);
    for (const file of files) {
      const source = readFileSync(resolve(SITE_DIR, 'src/islands', file), 'utf8');
      expect(/export default island\('([^']+)'/.exec(source)?.[1], file).toBe(islandNameOf(`./islands/${file}`));
    }
  });

  it('writes only names the client can find, with the search in both layouts and in the 404', async () => {
    for (const path of ['/', '/docs/', '/docs/router/', '/ui/', '/ui/components/', '/ui/docs/tree/', '/ui/docs/icons/', '/ui/docs/templates/', '/does-not-exist/']) {
      const found = await islandsOf(path);
      expect(found, path).toContain('search-docs');
      expect(found.filter((name) => !names.has(name)), path).toEqual([]);
    }
  });

  it('writes only names the client can find in the whole build', () => {
    const unknown = new Set<string>();
    for (const file of htmlFiles(resolve(SITE_DIR, 'dist/client'))) {
      for (const match of readFileSync(file, 'utf8').matchAll(/\sdata-island="([^"]*)"/g)) if (!names.has(match[1] ?? '')) unknown.add(match[1] ?? '');
    }
    expect([...unknown]).toEqual([]);
  });
});
