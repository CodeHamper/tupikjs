/**
 * Generates the Pagefind index after `vite build`, static under dist/client/pagefind/.
 *
 * Every page carries both languages in the same HTML (CSS hides one of them). So the search returns
 * snippets from one language only, each guide becomes two records: English at /docs/x/ and Portuguese
 * at /docs/x/?lang=pt-BR, each ignoring the elements of the other language. Pagefind separates one
 * index per language and the browser loads the one matching <html lang>.
 *
 * The landing pages / and /ui/ (Task 4) enter through their <main>: they have no data-pagefind-body
 * of their own, so the script marks the <main> in the HTML given to the index (the file in dist/ is
 * not changed). Each landing produces exactly one record per language, like the guides.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as pagefind from 'pagefind';

const distDir = fileURLToPath(new URL('../dist/client', import.meta.url));
const outputPath = join(distDir, 'pagefind');

/** Indexed variants: record language, hidden language, URL suffix and title attribute. */
const variants = [
  { lang: 'en', hide: 'pt-BR', query: '', titleAttr: 'data-title-en' },
  { lang: 'pt-BR', hide: 'en', query: '?lang=pt-BR', titleAttr: 'data-title-pt' },
];

/** Landing pages without their own data-pagefind-body, indexed by <main> (paths relative to dist/client/). */
const landingPages = new Set(['index.html', 'framework/index.html', 'pages/index.html', 'examples/index.html', 'ui/index.html', 'ui/components/index.html']);

/**
 * Marks the <main> as the index body of a landing and copies the data-title-* of the <html> into it
 * (Layout/UiLayout): without that, Pagefind's `title[data-title-*]` selector does not resolve inside
 * the body and the result would come without a title, as in the DocPage article.
 */
function landingHtml(html) {
  const en = /<html\b[^>]*\bdata-title-en="([^"]*)"/.exec(html)?.[1] ?? '';
  const pt = /<html\b[^>]*\bdata-title-pt="([^"]*)"/.exec(html)?.[1] ?? '';
  const attrs = en && pt ? ` data-title-en="${en}" data-title-pt="${pt}"` : '';
  return html.replace(/<main\b([^>]*)>/, `<main$1 data-pagefind-body data-pagefind-meta="title[data-title-en]"${attrs}>`);
}

/** Every HTML under dist/client/, recursively. */
function htmlFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return htmlFiles(path);
    return entry.name.endsWith('.html') ? [path] : [];
  });
}

/** Public URL of a file: dist/client/docs/router/index.html → /docs/router/. */
function urlOf(file) {
  return `/${relative(distDir, file).split(sep).join('/')}`.replace(/index\.html$/, '');
}

/** HTML of one variant: <html lang> in its language and the other language marked with data-pagefind-ignore. */
function variantHtml(html, { lang, hide, titleAttr }) {
  const hidden = new RegExp(`<(?!html\\b)([a-z][a-z0-9]*)\\b([^>]*\\slang="${hide}")`, 'g');
  return html
    .replace(/<html\b([^>]*)\slang="[^"]*"/, `<html$1 lang="${lang}"`)
    .replace(hidden, '<$1$2 data-pagefind-ignore')
    .replace('data-pagefind-meta="title[data-title-en]"', `data-pagefind-meta="title[${titleAttr}]"`);
}

/** Size of a folder in bytes. */
function dirSize(dir) {
  return readdirSync(dir, { withFileTypes: true }).reduce((total, entry) => {
    const path = join(dir, entry.name);
    return total + (entry.isDirectory() ? dirSize(path) : statSync(path).size);
  }, 0);
}

const started = performance.now();
const { index, errors: createErrors } = await pagefind.createIndex({});
if (!index) throw new Error(`Pagefind: ${createErrors.join('; ')}`);

let records = 0;
for (const file of htmlFiles(distDir)) {
  const html = readFileSync(file, 'utf8');
  const rel = relative(distDir, file).split(sep).join('/');
  const landing = (landingPages.has(rel) || rel.startsWith('packages/')) && !html.includes('data-pagefind-body');
  if (!html.includes('data-pagefind-body') && !landing) continue;
  const source = landing ? landingHtml(html) : html;
  for (const variant of variants) {
    const { errors } = await index.addHTMLFile({ url: `${urlOf(file)}${variant.query}`, content: variantHtml(source, variant) });
    if (errors.length > 0) throw new Error(`Pagefind (${file}): ${errors.join('; ')}`);
    records += 1;
  }
}

const { errors: writeErrors } = await index.writeFiles({ outputPath });
if (writeErrors.length > 0) throw new Error(`Pagefind: ${writeErrors.join('; ')}`);
await pagefind.close();

const kb = (dirSize(outputPath) / 1024).toFixed(1);
console.log(`[search] ${records} records (${records / variants.length} pages × ${variants.length} languages), ${kb} KiB in dist/client/pagefind, ${Math.round(performance.now() - started)} ms`);
