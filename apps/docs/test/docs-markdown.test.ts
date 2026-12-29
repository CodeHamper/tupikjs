import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { renderMarkdown } from '@tupik/pages/content';
import { docs } from '@site-data/docs';
import { SITE_URL } from '@site-data/site';
import { docMdHref, docsLlmsTxt } from '@site-lib/doc-markdown';
import { htmlToMarkdown } from '@site-lib/html-markdown';
import { createSite } from '../src/site.js';
import { staticPaths } from '../src/static/index.js';

const SITE_DIR = fileURLToPath(new URL('..', import.meta.url));

// Every docs route, as the app globs them; keys match `import.meta.glob('./pages/**/*.tsx')`.
const PAGES = Object.fromEntries(
  Object.entries(import.meta.glob('../src/pages/{_layout,_404,docs/**/*}.tsx', { eager: true })).map(([file, module]) => [
    file.replace('../src', ''),
    module,
  ]),
);

const app = createSite(PAGES, {});

async function get(path: string) {
  return app.fetch(new Request(`http://localhost${path}`, { headers: { accept: 'text/html' } }));
}

describe('htmlToMarkdown', () => {
  const en = (html: string) => htmlToMarkdown(html, { lang: 'en', baseUrl: 'https://example.test/docs/x/' });

  it('keeps one language and drops the other', () => {
    const html = '<h2><span lang="en">Install</span><span lang="pt-BR">Instalar</span></h2><p lang="en">Run it.</p><p lang="pt-BR">Rode.</p>';
    expect(en(html)).toBe('## Install\n\nRun it.\n');
    expect(htmlToMarkdown(html, { lang: 'pt-BR' })).toBe('## Instalar\n\nRode.\n');
  });

  it('writes inline code, emphasis and links, resolving site paths and anchors', () => {
    expect(en('<p>Use <code>ctx.json</code>, <strong>always</strong> and <em>never</em>; see <a href="/docs/schema/">schema</a> and <a href="#top">top</a>.</p>')).toBe(
      'Use `ctx.json`, **always** and *never*; see [schema](https://example.test/docs/schema/) and [top](https://example.test/docs/x/#top).\n',
    );
    expect(en('<p>a <code>x `y` z</code> b &amp; 2 * 3</p>')).toBe('a ``x `y` z`` b & 2 \\* 3\n');
  });

  it('writes a code figure as a fenced block named after its file, without the copy control', () => {
    const html =
      '<figure class="code-block"><figcaption><span>app.ts</span><button type="button"><span lang="en">copy</span></button></figcaption>' +
      '<pre><code><span class="tok-keyword">const</span> a = &quot;b&quot;;\n\nexport { a };</code></pre><p class="visually-hidden" role="status"></p></figure>';
    expect(en(html)).toBe('```ts\nconst a = "b";\n\nexport { a };\n```\n');
  });

  it('picks the code block of the language and a longer fence around backticks', () => {
    const html = '<pre lang="en"><code>// hello\n```</code></pre><pre lang="pt-BR"><code>// oi</code></pre>';
    expect(en(html)).toBe('````\n// hello\n```\n````\n');
  });

  it('writes lists, nested lists and tables', () => {
    expect(en('<ul><li>one <code>a</code></li><li>two<ul><li>inner</li></ul></li></ul><ol><li>first</li><li>second</li></ol>')).toBe(
      '- one `a`\n- two\n  - inner\n\n1. first\n2. second\n',
    );
    expect(en('<div><table><thead><tr><th>Name</th><th>Type</th></tr></thead><tbody><tr><td><code>a | b</code></td><td>x<br>y</td></tr></tbody></table></div>')).toBe(
      '| Name | Type |\n| --- | --- |\n| `a \\| b` | x y |\n',
    );
  });

  it('escapes pipes in table cells without doubling backslashes or breaking inline code', () => {
    const html =
      '<table><thead><tr>' +
      '<th>DEFAULT_REDACT_KEYS</th><th><code>limit</code></th><th>Above <code>limit</code> bytes</th>' +
      '<th>a|b</th><th>a\\b</th><th>a\\|b</th><th>a\\\\|b</th><th>a*b</th>' +
      '<th><code>a | b</code></th><th><code>a\\b</code></th>' +
      '</tr></thead></table>';
    const markdown = en(html);
    const row = (...cells: readonly string[]): string => `| ${cells.join(' | ')} |`;
    expect(markdown).toBe(
      [
        row(
          String.raw`DEFAULT\_REDACT\_KEYS`,
          '`limit`',
          'Above `limit` bytes',
          String.raw`a\|b`,
          String.raw`a\\b`,
          String.raw`a\\\|b`,
          String.raw`a\\\\\|b`,
          String.raw`a\*b`,
          "`a \\| b`",
          "`a\\b`",
        ),
        row(...Array.from({ length: 10 }, () => '---')),
      ].join('\n') + '\n',
    );
    // GFM renders every cell back to the text or inline code of the HTML, keeping the table columns aligned.
    expect(renderMarkdown(markdown)).toBe(
      [
        '<table>',
        '<thead>',
        String.raw`<tr><th>DEFAULT_REDACT_KEYS</th><th><code>limit</code></th><th>Above <code>limit</code> bytes</th><th>a|b</th><th>a\b</th><th>a\|b</th><th>a\\|b</th><th>a*b</th><th><code>a | b</code></th><th><code>a\b</code></th></tr>`,
        '</thead>',
        '</table>',
      ].join('\n'),
    );
  });

  it('writes a callout as a quote and leaves scripts, buttons and hidden nodes out', () => {
    expect(en('<aside class="callout"><p>Careful.</p></aside><script>var a = "<p>no</p>";</script><button>x</button><p hidden>h</p><p data-pagefind-ignore>i</p>')).toBe('> Careful.\n');
  });

  it('answers an empty string for no content', () => {
    expect(en('<div><button>x</button></div>')).toBe('');
  });
});

describe('docs Markdown twins', () => {
  it('serves every docs page as Markdown in both languages', async () => {
    expect(docs.length).toBeGreaterThan(40);
    for (const doc of docs) {
      const page = await get(`/docs/${doc.slug}/`);
      expect(page.status, doc.slug).toBe(200);
      const html = await page.text();
      const headings = [...html.matchAll(/<h2[^>]*>(?:<span lang="en">)?([^<]+)</g)].map((match) => match[1] ?? '');
      for (const [lang, k] of [['en', 'en'], ['pt-BR', 'pt']] as const) {
        const path = docMdHref(doc.slug, lang);
        const res = await get(path);
        expect(res.status, path).toBe(200);
        expect(res.headers.get('content-type'), path).toBe('text/markdown; charset=utf-8');
        const text = await res.text();
        expect(text.startsWith(`# ${doc.title[k]}\n\n> ${doc.description[k]}\n\n${lang === 'en' ? 'Source' : 'Fonte'}: ${SITE_URL}/docs/${doc.slug}/\n`), path).toBe(true);
        // Outside code, no markup of the page is left (code samples may show HTML and JSX).
        const prose = text.replace(/^(`{3,})[^\n]*\n[\s\S]*?\n\1$/gm, '').replace(/(`+)[^\n]*?\1/g, '');
        expect(prose, path).not.toMatch(/<\/?(span|p|div|figure|button|script)\b/);
        expect(text, path).not.toContain('$ cat docs/');
        expect(text.length, path).toBeGreaterThan(300);
        expect(text.match(/^# /gm)?.length ?? 0, path).toBeGreaterThanOrEqual(1);
      }
      expect(html, doc.slug).toContain(`<link rel="alternate" href="${docMdHref(doc.slug)}" type="text/markdown">`);
      // The first section heading of the page is in the English twin (text only: inline code is written with backticks).
      const first = headings.find((heading) => /^[\w .,:'-]+$/.test(heading.trim()) && heading.trim() !== '');
      if (first !== undefined) expect(await (await get(docMdHref(doc.slug))).text(), doc.slug).toContain(`## ${first.trim()}`);
    }
  }, 120_000);

  it('writes a different text for each language of a translated page', async () => {
    const en = await (await get('/docs/quickstart.md')).text();
    const pt = await (await get('/docs/quickstart.pt-BR.md')).text();
    expect(en).toContain('## 1. Install');
    expect(en).not.toContain('## 1. Instalar');
    expect(pt).toContain('## 1. Instalar');
    expect(en).toContain('```sh\npnpm add @tupik/core @tupik/node\n```');
    expect(en).toContain("```ts\nimport { createApp, createModule } from '@tupik/core';");
    expect(en).toContain(`[\`schema\`](${SITE_URL}/docs/schema/)`);
  });

  it('keeps table cell escapes single in the Markdown twins', async () => {
    const tracing = await (await get('/docs/middleware/tracing.md')).text();
    expect(tracing).toContain('DEFAULT\\_REDACT\\_KEYS');
    expect(tracing).not.toContain('DEFAULT\\\\_REDACT');
    const api = await (await get('/docs/api.md')).text();
    expect(api).toContain('Above \\`limit\\` bytes');
    expect(api).not.toContain('Above \\\\`limit');
  });

  it('answers 404 for a twin of a page that does not exist', async () => {
    for (const path of ['/docs/nao-existe.md', '/docs/nao-existe.pt-BR.md', '/docs/middleware/nao-existe.md', '/docs/recipes/nao-existe.md', '/docs/middleware/cors.txt']) {
      expect((await get(path)).status, path).toBe(404);
    }
  });

  it('keeps the HTML routes answering next to the twins', async () => {
    for (const path of ['/docs/', '/docs/quickstart/', '/docs/security/', '/docs/recipes/webhooks/', '/docs/middleware/', '/docs/middleware/cors/']) {
      expect((await get(path)).status, path).toBe(200);
    }
    expect((await get('/docs/security')).status).toBe(308);
    expect((await get('/docs/a/b/')).status).toBe(404);
  });

  it('lists every twin in /docs/llms.txt', async () => {
    const res = await get('/docs/llms.txt');
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('text/plain; charset=utf-8');
    const text = await res.text();
    expect(text).toBe(docsLlmsTxt());
    for (const doc of docs) {
      expect(text, doc.slug).toContain(`](${SITE_URL}${docMdHref(doc.slug)})`);
      expect(text, doc.slug).toContain(`](${SITE_URL}${docMdHref(doc.slug, 'pt-BR')})`);
    }
    expect(staticPaths()).toContain('/docs/llms.txt');
  });

  it('points the project llms.txt at the docs index', () => {
    expect(readFileSync(resolve(SITE_DIR, 'public/llms.txt'), 'utf8')).toContain(`${SITE_URL}/docs/llms.txt`);
  });

  it('writes the twins and the index in the static build', () => {
    const out = resolve(SITE_DIR, 'dist/client');
    for (const doc of docs) {
      for (const lang of ['en', 'pt-BR'] as const) {
        const file = resolve(out, docMdHref(doc.slug, lang).slice(1));
        expect(existsSync(file), file).toBe(true);
        expect(readFileSync(file, 'utf8').startsWith('# '), file).toBe(true);
      }
    }
    expect(existsSync(resolve(out, 'docs/llms.txt'))).toBe(true);
    // The twins are files for agents, not pages: the sitemap lists none.
    expect(readFileSync(resolve(out, 'sitemap.xml'), 'utf8')).not.toContain('.md');
  });
});
