/**
 * Gera o índice de busca (Pagefind) depois do `astro build`, 100% estático em dist/pagefind/.
 *
 * Cada página tem os dois idiomas no mesmo HTML (o CSS esconde um deles). Para a busca devolver
 * trechos de um idioma só, cada guia vira dois registros: o inglês em /docs/x/ e o português em
 * /docs/x/?lang=pt-BR, cada um ignorando os elementos do outro idioma. O Pagefind separa um índice
 * por idioma e o navegador carrega o que corresponde a <html lang>.
 *
 * As páginas-landing / e /ui/ (Task 4) entram pelo <main>: elas não têm data-pagefind-body
 * próprio, então o script marca o <main> no HTML dado ao índice (o arquivo em dist/ não muda).
 * Cada landing gera exatamente um registro por idioma, como os guias — sem duplicar variantes.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as pagefind from 'pagefind';

const distDir = fileURLToPath(new URL('../dist', import.meta.url));
const outputPath = join(distDir, 'pagefind');

/** Variantes indexadas: idioma do registro, idioma escondido, sufixo da URL e atributo do título. */
const variants = [
  { lang: 'en', hide: 'pt-BR', query: '', titleAttr: 'data-title-en' },
  { lang: 'pt-BR', hide: 'en', query: '?lang=pt-BR', titleAttr: 'data-title-pt' },
];

/** Páginas-landing sem data-pagefind-body próprio, indexadas pelo <main> (caminhos relativos a dist/). */
const landingPages = new Set(['index.html', 'framework/index.html', 'pages/index.html', 'ui/index.html']);

/**
 * Marca o <main> como corpo do índice de uma landing e copia para ele os data-title-* do
 * <html> (Layout/UiLayout): sem isso o seletor `title[data-title-*]` do Pagefind não resolve
 * dentro do corpo e o resultado viria sem título, como acontece no artigo de DocPage.
 */
function landingHtml(html) {
  const en = /<html\b[^>]*\bdata-title-en="([^"]*)"/.exec(html)?.[1] ?? '';
  const pt = /<html\b[^>]*\bdata-title-pt="([^"]*)"/.exec(html)?.[1] ?? '';
  const attrs = en && pt ? ` data-title-en="${en}" data-title-pt="${pt}"` : '';
  return html.replace(/<main\b([^>]*)>/, `<main$1 data-pagefind-body data-pagefind-meta="title[data-title-en]"${attrs}>`);
}

/** Todos os HTML de dist/, recursivo. */
function htmlFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return htmlFiles(path);
    return entry.name.endsWith('.html') ? [path] : [];
  });
}

/** URL pública de um arquivo: dist/docs/router/index.html → /docs/router/. */
function urlOf(file) {
  return `/${relative(distDir, file).split(sep).join('/')}`.replace(/index\.html$/, '');
}

/** HTML de uma variante: <html lang> no idioma dela e o outro idioma marcado com data-pagefind-ignore. */
function variantHtml(html, { lang, hide, titleAttr }) {
  const hidden = new RegExp(`<(?!html\\b)([a-z][a-z0-9]*)\\b([^>]*\\slang="${hide}")`, 'g');
  return html
    .replace(/<html\b([^>]*)\slang="[^"]*"/, `<html$1 lang="${lang}"`)
    .replace(hidden, '<$1$2 data-pagefind-ignore')
    .replace('data-pagefind-meta="title[data-title-en]"', `data-pagefind-meta="title[${titleAttr}]"`);
}

/** Soma o tamanho de uma pasta em bytes. */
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
  const landing = landingPages.has(rel) && !html.includes('data-pagefind-body');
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
console.log(`[search] ${records} registros (${records / variants.length} páginas × ${variants.length} idiomas), ${kb} KiB em dist/pagefind, ${Math.round(performance.now() - started)} ms`);
