import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { OG_SIZE, ogCards, ogImagePath } from '@site-data/og';
import { uiDocMdHref, uiDocs } from '@site-data/ui';
import { uiLlmsFull, uiLlmsTxt, uiPageMarkdown } from '@site-lib/ui-page-markdown';
import { createSite } from '../src/site.js';
import { paths as extrasPaths } from '../src/static/extras.js';

// Same key shape as `import.meta.glob('./pages/**/*.tsx', { eager: true })` in src/app.ts.
const PAGES = import.meta.glob('../src/pages/**/*.tsx', { eager: true });
const app = createSite(PAGES, {});

const SITE_DIR = resolve(import.meta.dirname, '..');

async function get(path: string, accept = '*/*') {
  return app.fetch(new Request(`http://localhost${path}`, { headers: { accept } }));
}

/** Width and height of a PNG from its IHDR chunk (bytes 16..23, big-endian). */
function pngSize(bytes: Uint8Array): { width: number; height: number } {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return { width: view.getUint32(16), height: view.getUint32(20) };
}

function expectPng(bytes: Uint8Array) {
  expect([...bytes.slice(0, 8)]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  expect(pngSize(bytes)).toEqual({ width: OG_SIZE.width, height: OG_SIZE.height });
}

describe('generated files', () => {
  it('exposes a distinct share image path for every card', () => {
    expect(ogCards.length).toBeGreaterThan(0);
    expect(new Set(ogCards.map((card) => ogImagePath(card.path))).size).toBe(ogCards.length);
    expect(extrasPaths()).toEqual(expect.arrayContaining(ogCards.map((card) => ogImagePath(card.path))));
  }, 60_000);

  it('serves the Open Graph image as image/png at the advertised path', async () => {
    const res = await get('/og/index.png');
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('image/png');
    expectPng(new Uint8Array(await res.arrayBuffer()));
  }, 30_000);

  it('answers 404 for an unknown card instead of rendering one', async () => {
    const res = await get('/og/does-not-exist.png');
    expect(res.status).toBe(404);
  });

  it('renders a PNG through renderOgImage', async () => {
    const card = ogCards[0];
    if (card === undefined) throw new Error('ogCards is empty');
    const { renderOgImage } = await import('../src/lib/og/render.js');
    expectPng(await renderOgImage(card));
  }, 30_000);

  it('serves the Markdown twin of every UI page in both languages', async () => {
    for (const doc of uiDocs) {
      for (const [lang, path] of [
        ['en', uiDocMdHref(doc.slug)],
        ['pt-BR', uiDocMdHref(doc.slug, 'pt-BR')],
      ] as const) {
        const res = await get(path);
        expect(res.status, path).toBe(200);
        expect(res.headers.get('content-type'), path).toBe('text/markdown; charset=utf-8');
        expect(await res.text(), path).toBe(uiPageMarkdown(doc, lang));
      }
    }
  });

  it('keeps the Markdown twins out of the extras paths and lists the llms files', () => {
    const paths = extrasPaths();
    expect(new Set(paths).size).toBe(paths.length);
    for (const doc of uiDocs) {
      expect(paths).not.toContain(uiDocMdHref(doc.slug));
      expect(paths).not.toContain(uiDocMdHref(doc.slug, 'pt-BR'));
    }
    expect(paths).toEqual(expect.arrayContaining(['/metrics/', '/ui/llms.txt', '/ui/llms-full.txt', '/ui/AGENTS.md']));
  });

  it('serves the UI llms files from the shared docs helpers', async () => {
    const index = await get('/ui/llms.txt');
    expect(index.status).toBe(200);
    expect(index.headers.get('content-type')).toBe('text/plain; charset=utf-8');
    expect(await index.text()).toBe(uiLlmsTxt());

    const full = await get('/ui/llms-full.txt');
    expect(full.status).toBe(200);
    expect(full.headers.get('content-type')).toBe('text/plain; charset=utf-8');
    expect(await full.text()).toBe(uiLlmsFull());

    const agents = await get('/ui/AGENTS.md');
    expect(agents.status).toBe(200);
    expect(agents.headers.get('content-type')).toBe('text/markdown; charset=utf-8');
    const text = await agents.text();
    expect(text.length).toBeGreaterThan(100);
    expect(text).toContain('Tupik UI');
  });

  it('writes the root llms files to the output directory given to build-llms.mjs', () => {
    const out = mkdtempSync(join(tmpdir(), 'tupik-llms-'));
    try {
      execFileSync(process.execPath, [resolve(SITE_DIR, '../../scripts/build-llms.mjs'), out], { cwd: SITE_DIR, stdio: 'pipe' });
      const index = readFileSync(join(out, 'llms.txt'), 'utf8');
      const full = readFileSync(join(out, 'llms-full.txt'), 'utf8');
      expect(index.startsWith('# ')).toBe(true);
      expect(index).toContain('## Packages');
      expect(full).toContain('<!-- source: skills/tupik/SKILL.md -->');
      expect(full.length).toBeGreaterThan(index.length);
    } finally {
      rmSync(out, { recursive: true, force: true });
    }
  }, 60_000);
});
