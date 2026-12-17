import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { uiDocMdHref, uiDocs } from '@site-data/ui';
import { uiManifest } from '@site-data/ui/manifest';
import { uiLlmsTxt } from '@site-lib/ui-page-markdown';
import { createSite } from '../src/site.js';
import { paths as extrasPaths } from '../src/static/extras.js';
import manifestPage from '../src/pages/ui/manifest.json.js';

const SITE_DIR = fileURLToPath(new URL('..', import.meta.url));
const GENERATED = resolve(SITE_DIR, 'src/data/ui/manifest.generated.json');

const app = createSite({ '/pages/ui/manifest.json.tsx': manifestPage }, {});

async function get(path: string) {
  return app.fetch(new Request(`http://localhost${path}`));
}

const slugs = new Set(uiDocs.map((doc) => doc.slug));

describe('/ui/manifest.json', () => {
  it('is the manifest of the package as it is now', () => {
    // The committed copy must match packages/ui (CSS, scripts and specs): run `pnpm ui:manifest` after changing them.
    const script = resolve(SITE_DIR, '../../scripts/build-ui-manifest.mjs');
    expect(() => execFileSync(process.execPath, [script, '--check'], { cwd: SITE_DIR, stdio: 'pipe' })).not.toThrow();
  });

  it('serves the manifest as JSON, byte for byte', async () => {
    const res = await get('/ui/manifest.json');
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('application/json; charset=utf-8');
    const body = await res.text();
    expect(body).toBe(readFileSync(GENERATED, 'utf8'));
    const manifest = JSON.parse(body) as typeof uiManifest;
    expect(manifest.format).toBe(1);
    expect(manifest.package.name).toBe('@tupik/ui');
    expect(manifest.components.length).toBeGreaterThan(50);
    expect(manifest.tokens.length).toBeGreaterThan(100);
  });

  it('is a static path of the build and is listed in the UI llms.txt', () => {
    expect(extrasPaths()).toContain('/ui/manifest.json');
    expect(uiLlmsTxt()).toContain('https://tupik.org/ui/manifest.json');
    expect(uiManifest.links.manifest).toBe('https://tupik.org/ui/manifest.json');
  });

  it('is written by the static build', () => {
    const file = resolve(SITE_DIR, 'dist/client/ui/manifest.json');
    expect(existsSync(file)).toBe(true);
    expect(readFileSync(file, 'utf8')).toBe(readFileSync(GENERATED, 'utf8'));
  });

  it('points every component at a docs page that exists', () => {
    for (const component of uiManifest.components) {
      expect(slugs.has(component.doc.slug), `${component.id} -> ${component.doc.slug}`).toBe(true);
      expect(component.doc.url).toBe(`https://tupik.org/ui/docs/${component.doc.slug}/#contract`);
      expect(component.doc.markdown).toBe(`https://tupik.org${uiDocMdHref(component.doc.slug)}`);
      expect(component.doc.markdownPt).toBe(`https://tupik.org${uiDocMdHref(component.doc.slug, 'pt-BR')}`);
    }
  });
});
