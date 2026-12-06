import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

/** Versão publicada (todos os pacotes andam juntos); os textos do site anunciam esta versão. */
const VERSION = JSON.parse(readFileSync(new URL('../../../packages/core/package.json', import.meta.url), 'utf8')).version;
const VERSION_RE = VERSION.replace(/\./g, '\\.');

const docsDir = fileURLToPath(new URL('..', import.meta.url));
const distDir = join(docsDir, 'dist');

/** Lê um HTML gerado pelo build, relativo à raiz de dist/. */
function readDistHtml(path) {
  return readFileSync(join(distDir, path), 'utf8');
}

/**
 * Concatena o CSS emitido pelo Astro em dist/_astro. O minificador do Vite 8 reescreve
 * `(max-width:X)` como `(width<=X)` e `(min-width:X)` como `(width>=X)`; os testes leem a forma clássica.
 */
function readDistCss() {
  const astroDir = join(distDir, '_astro');
  const cssFiles = readdirSync(astroDir).filter((name) => name.endsWith('.css'));
  assert.ok(cssFiles.length > 0, 'nenhum arquivo CSS foi emitido em dist/_astro');
  return cssFiles
    .map((name) => readFileSync(join(astroDir, name), 'utf8'))
    .join('\n')
    .replace(/\(width<=([^)]+)\)/g, '(max-width:$1)')
    .replace(/\(width>=([^)]+)\)/g, '(min-width:$1)');
}

/** Remove <script> e <style> para inspecionar só o conteúdo renderizado. */
function bodyMarkup(html) {
  return html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '');
}

/** Remove elementos rotulados como meta (data-target="true"); meta nunca é resultado. */
function withoutTargets(html) {
  return html.replace(/<([a-z0-9]+)[^>]*\sdata-target="true"[^>]*>[\s\S]*?<\/\1>/g, '');
}

/** Texto de todos os elementos com lang="x" (exceto <html>), sem tags. */
function textInLang(html, lang) {
  const markup = bodyMarkup(html).replace(/<html[^>]*>/, '');
  const out = [];
  const opener = new RegExp(`<([a-z0-9]+)[^>]*\\slang="${lang}"[^>]*>`, 'g');
  for (const match of markup.matchAll(opener)) {
    const tag = match[1];
    const start = match.index + match[0].length;
    // Conta aberturas/fechamentos do mesmo tag para achar o fechamento correto.
    const scanner = new RegExp(`<${tag}\\b[^>]*>|</${tag}>`, 'g');
    scanner.lastIndex = start;
    let depth = 1;
    let end = markup.length;
    for (const piece of markup.slice(start).matchAll(new RegExp(scanner.source, 'g'))) {
      depth += piece[0].startsWith('</') ? -1 : 1;
      if (depth === 0) {
        end = start + piece.index;
        break;
      }
    }
    out.push(markup.slice(start, end).replace(/<[^>]+>/g, ''));
  }
  return out.join(' ');
}

/**
 * Entradas do índice /docs/ no build (slug, título EN/PT e seção), na ordem da página. O índice sai de
 * src/data/docs.ts, então o teste lê dele em vez de manter listas próprias que envelhecem junto.
 */
function docsIndexEntries() {
  const file = join(distDir, 'docs', 'index.html');
  if (!existsSync(file)) return { entries: [], sections: [] };
  const html = readFileSync(file, 'utf8');
  const entries = [];
  const sections = [];
  for (const [group] of html.matchAll(/<section class="docs-index__group"[\s\S]*?<\/section>/g)) {
    const [, section] = group.match(/data-docs-section="([a-z]+)"/) ?? [];
    const title = group.match(/<h2 class="docs-index__group-title"[^>]*>\s*<span lang="en">([^<]*)<\/span><span lang="pt-BR">([^<]*)<\/span>/);
    if (section && title) sections.push([section, title[1], title[2]]);
    for (const [, slug, en, pt] of group.matchAll(/<li class="docs-index__item">\s*<a href="\/docs\/([^"]+)\/">[\s\S]*?<span lang="en">([^<]*)<\/span><span lang="pt-BR">([^<]*)<\/span>/g)) {
      entries.push({ slug, en, pt, section });
    }
  }
  return { entries, sections };
}

const indexData = docsIndexEntries();
/** Seções da navegação, na ordem: [id, título EN, título PT]. */
const docSections = indexData.sections;
/** Todas as entradas da sidebar e do índice (guias de topo, receitas, referência e filhos de middleware). */
const indexEntries = indexData.entries;
const topEntries = indexEntries.filter((entry) => !entry.slug.startsWith('middleware/'));
const middlewareEntries = indexEntries.filter((entry) => entry.slug.startsWith('middleware/'));
const slugs = topEntries.map((entry) => entry.slug);
const docTitlesEn = topEntries.map((entry) => entry.en);
const docTitlesPt = topEntries.map((entry) => entry.pt);
const middlewareSlugs = middlewareEntries.map((entry) => entry.slug.slice('middleware/'.length));
const middlewareTitlesEn = middlewareEntries.map((entry) => entry.en);
const middlewareTitlesPt = middlewareEntries.map((entry) => entry.pt);
/** Os dez guias do footer (as demais entradas usam footer: false em docs.ts). Recorte editorial, não um espelho. */
const footerSlugs = ['quickstart', 'examples', 'security', 'audit', 'schema', 'client', 'openapi', 'middleware', 'node', 'api'];
/** Número de entradas de /docs/ (sidebar e índice), sem contar o próprio índice. */
const docEntryCount = indexEntries.length;
/** Escapa como o Astro faz em expressões de texto. */
const escapeHtml = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const allDocSlugs = indexEntries.map((entry) => entry.slug);
/** Ordem da sidebar e do prev/next: a mesma em que o índice agrupa as seções. */
const orderedDocSlugs = allDocSlugs;
/** Seção de cada guia, como o índice a agrupa. */
const sectionOf = (slug) => indexEntries.find((entry) => entry.slug === slug)?.section;

/** Caminhos HTML relativos à raiz de dist/ para o índice e cada entrada de /docs/. */
function docHtmlPaths() {
  return ['docs/index.html', ...allDocSlugs.map((slug) => `docs/${slug}/index.html`)];
}

/** Páginas montadas com UiLayout (família em /, /framework/ e /pages/): ícones são SVG do Tupik UI, sem tokens.css. */
const uiLayoutPaths = ['index.html', 'framework/index.html', 'pages/index.html'];
const allHtmlPaths = [...uiLayoutPaths, 'metrics/index.html', ...docHtmlPaths()];

/** Pastas dos pacotes do framework: fora a Tupik UI e o Tupik Pages, que têm linhas de versão próprias. */
function frameworkPackageDirs() {
  return readdirSync(join(docsDir, '..', '..', 'packages'), { withFileTypes: true }).filter(
    (entry) =>
      entry.isDirectory() &&
      entry.name !== 'ui' &&
      entry.name !== 'pages' &&
      !entry.name.startsWith('ui-') &&
      JSON.parse(readFileSync(join(docsDir, '..', '..', 'packages', entry.name, 'package.json'), 'utf8')).private !== true,
  );
}

/** Páginas de doc do Tupik UI (/ui/docs/<slug>/), também indexadas na busca. */
const uiDocCount = existsSync(join(distDir, 'ui', 'docs'))
  ? readdirSync(join(distDir, 'ui', 'docs'), { withFileTypes: true }).filter((entry) => entry.isDirectory()).length
  : 0;

/** Caminho público (com barra final) de um HTML em dist/. */
function publicPath(htmlPath) {
  return '/' + htmlPath.replace(/index\.html$/, '');
}

// ---------------------------------------------------------------------------
// Build: home, métricas, índice e uma página por entrada do índice (lida do próprio build, sem contagem fixa).
// A seção /ui (Tupik UI) tem teste próprio em test/ui.test.mjs e fica fora desta contagem.
// ---------------------------------------------------------------------------

test('o build gera exatamente as páginas do índice e nenhuma a mais', () => {
  assert.ok(indexEntries.length > 0, 'índice /docs/ vazio ou ausente no build');
  assert.equal(new Set(allHtmlPaths).size, allHtmlPaths.length, 'página duplicada');
  function listHtml(dir, prefix = '') {
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const rel = prefix + entry.name;
      if (entry.isDirectory()) return rel === 'ui' ? [] : listHtml(join(dir, entry.name), rel + '/');
      return entry.name.endsWith('.html') ? [rel] : [];
    });
  }
  assert.deepEqual(listHtml(distDir).sort(), [...allHtmlPaths].sort());
  for (const path of allHtmlPaths) {
    assert.ok(existsSync(join(distDir, path)), `HTML ausente: ${path}`);
  }
});

// ---------------------------------------------------------------------------
// URLs canônicas, SEO e GitHub
// ---------------------------------------------------------------------------

test('cada página declara canonical e og:url próprios em https://tupik.org', () => {
  for (const path of allHtmlPaths) {
    const html = readDistHtml(path);
    const url = `https://tupik.org${publicPath(path)}`;
    assert.ok(html.includes(`<link rel="canonical" href="${url}">`), `canonical ${url} ausente em ${path}`);
    assert.ok(html.includes(`property="og:url" content="${url}"`), `og:url ${url} ausente em ${path}`);
    assert.match(html, /property="og:title"/, `og:title ausente em ${path}`);
    assert.match(html, /property="og:description"/, `og:description ausente em ${path}`);
  }
});

test('cada página declara alternates hreflang en / pt-BR no domínio canônico', () => {
  for (const path of allHtmlPaths) {
    const html = readDistHtml(path);
    const url = `https://tupik.org${publicPath(path)}`;
    assert.ok(html.includes(`hreflang="en" href="${url}"`), `hreflang en ausente em ${path}`);
    assert.ok(html.includes(`hreflang="pt-BR" href="${url}?lang=pt-BR"`), `hreflang pt-BR ausente em ${path}`);
    assert.ok(html.includes(`hreflang="x-default" href="${url}"`), `x-default ausente em ${path}`);
  }
});

/** Caminho do PNG de compartilhamento de uma página: '/' → '/og/index.png', '/docs/router/' → '/og/docs/router.png'. */
function ogImagePath(htmlPath) {
  const slug = publicPath(htmlPath).replace(/^\/+|\/+$/g, '');
  return `/og/${slug === '' ? 'index' : slug}.png`;
}

test('cada página declara og:image 1200x630 própria e twitter:card summary_large_image', () => {
  for (const path of allHtmlPaths) {
    const html = readDistHtml(path);
    const image = `https://tupik.org${ogImagePath(path)}`;
    assert.ok(html.includes(`property="og:image" content="${image}"`), `og:image ${image} ausente em ${path}`);
    assert.ok(html.includes('property="og:image:width" content="1200"'), `og:image:width ausente em ${path}`);
    assert.ok(html.includes('property="og:image:height" content="630"'), `og:image:height ausente em ${path}`);
    assert.ok(html.includes('property="og:image:type" content="image/png"'), `og:image:type ausente em ${path}`);
    assert.match(html, /property="og:image:alt" content="[^"]+"/, `og:image:alt ausente em ${path}`);
    assert.ok(html.includes('name="twitter:card" content="summary_large_image"'), `twitter:card ausente em ${path}`);
    assert.ok(html.includes(`name="twitter:image" content="${image}"`), `twitter:image ausente em ${path}`);
  }
});

test('o build gera um PNG 1200x630 para cada página', () => {
  for (const path of allHtmlPaths) {
    const file = join(distDir, ogImagePath(path));
    assert.ok(existsSync(file), `imagem de compartilhamento ausente: ${ogImagePath(path)}`);
    const png = readFileSync(file);
    assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', `${ogImagePath(path)} não é PNG`);
    // IHDR: largura e altura em big-endian nos bytes 16 a 23.
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630], `${ogImagePath(path)} fora de 1200x630`);
  }
});

test('o GitHub aponta apenas para github.com/CodeHamper/tupikjs', () => {
  for (const path of allHtmlPaths) {
    const html = readDistHtml(path);
    assert.ok(html.includes('https://github.com/CodeHamper/tupikjs'), `link do GitHub ausente em ${path}`);
    const others = (html.match(/https:\/\/github\.com\/[^"'\s<]*/g) ?? []).filter(
      (url) => url !== 'https://github.com/CodeHamper/tupikjs' && !url.startsWith('https://github.com/CodeHamper/tupikjs/'),
    );
    assert.deepEqual(others, [], `links GitHub inesperados em ${path}`);
  }
});

// ---------------------------------------------------------------------------
// i18n: inglês padrão, seletor EN / PT-BR e persistência
// ---------------------------------------------------------------------------

test('todas as páginas são servidas em inglês por padrão', () => {
  for (const path of allHtmlPaths) {
    const html = readDistHtml(path);
    assert.match(html, /<html[^>]*\slang="en"/, `<html lang="en"> ausente em ${path}`);
    assert.match(html, /<html[^>]*\sdata-lang="en"/, `data-lang="en" ausente em ${path}`);
    assert.match(html, /<title>[^<]+<\/title>/);
    assert.match(html, /property="og:locale" content="en_US"/, `og:locale en_US ausente em ${path}`);
    assert.match(html, /property="og:locale:alternate" content="pt_BR"/, `og:locale:alternate ausente em ${path}`);
  }
});

test('todas as páginas trazem o seletor de idioma EN / PT-BR no header', () => {
  for (const path of allHtmlPaths) {
    const html = readDistHtml(path);
    const header = html.match(/<header[^>]*class="site-header"[\s\S]*?<\/header>/)?.[0] ?? '';
    const group = header.match(/<div[^>]*class="lang-switch"[\s\S]*?<\/div>/)?.[0] ?? '';
    assert.ok(group, `seletor de idioma ausente do header em ${path}`);
    assert.match(group, /role="group"/);
    assert.match(group, /aria-label="Language"/);
    assert.match(group, /<button[^>]+data-set-lang="en"[^>]+aria-pressed="true"[^>]*>EN<\/button>/);
    assert.match(group, /<button[^>]+data-set-lang="pt-BR"[^>]+aria-pressed="false"[^>]*>PT-BR<\/button>/);
  }
});

test('cada trecho em inglês tem o par em português (mesma contagem de lang="en" e lang="pt-BR")', () => {
  for (const path of allHtmlPaths) {
    const markup = bodyMarkup(readDistHtml(path)).replace(/<html[^>]*>/, '');
    const en = markup.match(/\slang="en"/g)?.length ?? 0;
    const pt = markup.match(/\slang="pt-BR"/g)?.length ?? 0;
    assert.ok(en > 10, `poucos trechos traduzíveis em ${path}: ${en}`);
    assert.equal(en, pt, `pares desbalanceados em ${path}: en=${en} pt=${pt}`);
  }
});

test('o CSS esconde o idioma inativo: PT-BR oculto por padrão, EN oculto com data-lang="pt-BR"', () => {
  const css = readDistCss();
  assert.match(css, /html:not\(\[data-lang=["']?pt-BR["']?\]\) \[lang=["']?pt-BR["']?\]/);
  assert.match(css, /html\[data-lang=["']?pt-BR["']?\] \[lang=["']?en["']?\]/);
  const rule = css.match(/html:not\(\[data-lang[^{]*\{([^}]*)\}/)?.[1] ?? '';
  assert.match(rule, /display:\s*none/);
});

test('cada página guarda título e descrição nos dois idiomas para o script trocar', () => {
  for (const path of allHtmlPaths) {
    const html = readDistHtml(path);
    const root = html.match(/<html[^>]*>/)?.[0] ?? '';
    for (const attr of ['data-title-en', 'data-title-pt', 'data-description-en', 'data-description-pt']) {
      assert.match(root, new RegExp(`${attr}="[^"]+"`), `${attr} ausente em ${path}`);
    }
    const decode = (text) => text.replace(/&#38;|&amp;/g, '&');
    const titleEn = decode(root.match(/data-title-en="([^"]+)"/)?.[1] ?? '');
    const title = decode(html.match(/<title>([^<]*)<\/title>/)?.[1] ?? '');
    assert.equal(title, titleEn, `<title> não é o título em inglês em ${path}`);
  }
});

/** Extrai e executa o script de idioma em uma sandbox com DOM/storage simulados. */
function runLangScript(html, { search = '', stored = null } = {}) {
  const script = html.match(/<script[^>]*data-tupik-lang[^>]*>([\s\S]*?)<\/script>/)?.[1];
  assert.ok(script, 'script de idioma ausente');
  const rootTag = html.match(/<html[^>]*>/)?.[0] ?? '';
  const attrs = Object.fromEntries([...rootTag.matchAll(/([\w-]+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));
  const root = {
    attrs,
    getAttribute: (key) => attrs[key] ?? null,
    setAttribute: (key, value) => {
      attrs[key] = String(value);
    },
  };
  const storage = new Map(stored ? [['tupik-lang', stored]] : []);
  const listeners = {};
  const elements = [];
  const document = {
    documentElement: root,
    readyState: 'loading',
    title: '',
    querySelectorAll: (selector) => elements.filter((el) => el.matches(selector)),
    querySelector: () => null,
    addEventListener: (type, fn) => {
      listeners[type] = fn;
    },
  };
  const window = {
    location: { search, href: `https://tupik.org/docs/${search}` },
    localStorage: {
      getItem: (key) => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
    },
    history: {
      replaceState: (_state, _title, url) => {
        window.lastUrl = url;
      },
    },
  };
  vm.runInNewContext(script, { window, document, URLSearchParams, URL, JSON, String });
  return { root, document, window, storage, listeners, elements };
}

/** Elemento falso com atributos, para testar aria-label/aria-pressed. */
function fakeElement(attrs) {
  return {
    attrs,
    matches: (selector) => attrs[selector.replace(/^\[|\]$/g, '')] !== undefined,
    getAttribute: (key) => attrs[key] ?? null,
    setAttribute: (key, value) => {
      attrs[key] = String(value);
    },
  };
}

test('sem preferência salva, o script mantém o inglês', () => {
  const ctx = runLangScript(readDistHtml('index.html'));
  assert.equal(ctx.root.attrs.lang, 'en');
  assert.equal(ctx.root.attrs['data-lang'], 'en');
  assert.equal(ctx.document.title, 'Tupik: secure TypeScript web framework');
});

test('?lang=pt-BR troca para português e persiste no localStorage', () => {
  const ctx = runLangScript(readDistHtml('docs/index.html'), { search: '?lang=pt-BR' });
  assert.equal(ctx.root.attrs.lang, 'pt-BR');
  assert.equal(ctx.root.attrs['data-lang'], 'pt-BR');
  assert.equal(ctx.storage.get('tupik-lang'), 'pt-BR');
  assert.equal(ctx.document.title, 'Documentação · Tupik');
});

test('a preferência PT-BR salva no localStorage é aplicada sem query param', () => {
  const ctx = runLangScript(readDistHtml('docs/router/index.html'), { stored: 'pt-BR' });
  assert.equal(ctx.root.attrs['data-lang'], 'pt-BR');
  assert.equal(ctx.document.title, 'Roteador Radix · Documentação Tupik');
});

test('?lang=en tem prioridade sobre o localStorage e valores inválidos caem no inglês', () => {
  const forced = runLangScript(readDistHtml('index.html'), { search: '?lang=en', stored: 'pt-BR' });
  assert.equal(forced.root.attrs['data-lang'], 'en');
  assert.equal(forced.storage.get('tupik-lang'), 'en');
  const invalid = runLangScript(readDistHtml('index.html'), { search: '?lang=xx', stored: 'klingon' });
  assert.equal(invalid.root.attrs['data-lang'], 'en');
});

test('o seletor troca idioma, aria-pressed, aria-label, URL e persiste a escolha', () => {
  const ctx = runLangScript(readDistHtml('index.html'));
  const enButton = fakeElement({ 'data-set-lang': 'en', 'aria-pressed': 'true' });
  const ptButton = fakeElement({ 'data-set-lang': 'pt-BR', 'aria-pressed': 'false' });
  const nav = fakeElement({ 'data-aria-en': 'Main navigation', 'data-aria-pt': 'Navegação principal', 'aria-label': 'Main navigation' });
  ctx.elements.push(enButton, ptButton, nav);
  ctx.document.readyState = 'complete';
  ctx.listeners.DOMContentLoaded();

  assert.equal(ctx.window.tupikSetLang('pt-BR'), 'pt-BR');
  assert.equal(ctx.root.attrs['data-lang'], 'pt-BR');
  assert.equal(ctx.root.attrs.lang, 'pt-BR');
  assert.equal(ctx.storage.get('tupik-lang'), 'pt-BR');
  assert.equal(ctx.window.lastUrl, '/docs/?lang=pt-BR');
  assert.equal(ptButton.attrs['aria-pressed'], 'true');
  assert.equal(enButton.attrs['aria-pressed'], 'false');
  assert.equal(nav.attrs['aria-label'], 'Navegação principal');
  assert.equal(ctx.document.title, 'Tupik: framework web TypeScript seguro');

  ctx.window.tupikSetLang('en');
  assert.equal(ctx.root.attrs['data-lang'], 'en');
  assert.equal(ctx.storage.get('tupik-lang'), 'en');
  assert.equal(ctx.window.lastUrl, '/docs/');
  assert.equal(nav.attrs['aria-label'], 'Main navigation');
});

test('labels ARIA traduzíveis começam em inglês e têm a versão PT-BR', () => {
  for (const path of allHtmlPaths) {
    const html = readDistHtml(path);
    const tags = html.match(/<[a-z]+[^>]*data-aria-en="[^"]*"[^>]*>/g) ?? [];
    assert.ok(tags.length >= 3, `poucos aria-label traduzíveis em ${path}`);
    for (const tag of tags) {
      const en = tag.match(/data-aria-en="([^"]*)"/)?.[1];
      assert.match(tag, /data-aria-pt="[^"]+"/, `data-aria-pt ausente: ${tag}`);
      assert.ok(tag.includes(`aria-label="${en}"`), `aria-label inicial não está em inglês: ${tag}`);
    }
  }
});

// ---------------------------------------------------------------------------
// Layout compartilhado: header fixo, mascote, footer "made in Brazil", a11y
// ---------------------------------------------------------------------------

test('todas as páginas compartilham header com mascote, wordmark, badge de versão e nav principal', () => {
  for (const path of allHtmlPaths) {
    const html = readDistHtml(path);
    const header = html.match(/<header[^>]*class="site-header"[\s\S]*?<\/header>/)?.[0] ?? '';
    assert.ok(header, `header ausente em ${path}`);
    assert.match(header, /<img[^>]+src="\/mascot-tupi\.svg"/, `mascote ausente do header em ${path}`);
    assert.match(header, /class="brand__word"[^>]*>tupik/, `wordmark ausente em ${path}`);
    assert.match(header, new RegExp(`class="badge"[^>]*>v${VERSION_RE}<`), `badge de versão ausente em ${path}`);
    const nav = header.match(/<nav[^>]*class="site-nav"[\s\S]*?<\/nav>/)?.[0] ?? '';
    for (const [href, en, pt] of [
      ['/framework/', 'Framework', 'Framework'],
      ['/pages/', 'Pages', 'Pages'],
      ['/ui/', 'UI', 'UI'],
      ['/docs/', 'Docs', 'Docs'],
      ['/metrics/', 'Metrics', 'Métricas'],
    ]) {
      assert.match(
        nav,
        new RegExp(`href="${href}"[^>]*><span lang="en">${en}</span><span lang="pt-BR">${pt}</span></a>`),
        `nav ${en}/${pt} (via <T>) ausente em ${path}`,
      );
    }
    assert.match(nav, new RegExp(`href="https://github.com/CodeHamper/tupikjs"[^>]*><span lang="en">GitHub</span><span lang="pt-BR">GitHub</span><span class="visually-hidden">`), `nav GitHub ausente em ${path}`);
    assert.match(nav, /class="site-nav__divider"/, `divisor entre produtos e site ausente em ${path}`);
    assert.doesNotMatch(nav, /Benchmarks|#benchmarks/, `link Benchmarks ainda no menu em ${path}`);
  }
});

test('o header é fixo (sticky no topo)', () => {
  const css = readDistCss();
  const header = css.match(/\.site-header\{([^}]*)\}/)?.[1] ?? '';
  assert.match(header, /position:sticky/);
  assert.match(header, /top:0/);
});

// O gráfico "Downloads por dia" foi removido a pedido do autor; a página, os
// totais, a tabela de dados (details) e a tabela por pacote permanecem.
test('a página /metrics/ publica totais, lista diária e tabela por pacote, sem o gráfico', () => {
  const html = readDistHtml('metrics/index.html');
  assert.match(html, /<h1 id="metrics-title">/);
  assert.match(html, /Métricas/);
  assert.match(html, /href="\/metrics\/"[^>]*aria-current="page"|aria-current="page"[^>]*href="\/metrics\/"/);
  assert.doesNotMatch(html, /downloads-chart__(svg|line|area|label|grid|dot)/, 'gráfico de downloads ainda presente');
  assert.doesNotMatch(html, /<div class="downloads-chart">/, 'painel do gráfico ainda presente');
  assert.match(html, /<ol class="daily-bars">/, 'lista diária de downloads ausente');
  assert.ok((html.match(/class="daily-bars__row"/g) ?? []).length >= 1, 'lista diária sem dias');
  assert.match(html, /class="downloads-table"/);
  assert.match(html, /https:\/\/www\.npmjs\.com\/package\/@tupik\/core/);
  assert.ok((html.match(/npmjs\.com\/package\//g) ?? []).length >= 10, 'tabela com poucos pacotes');
  assert.match(html, /Dados atualizados/);
  assert.match(html, /Histórico desde/);
  // Numbers follow the page language: the en-US and pt-BR forms of the same value are both in the markup.
  const cells = html.match(/<td class="downloads-table__num">[\s\S]*?<\/td>/g) ?? [];
  assert.ok(cells.length > 0, 'tabela sem números');
  for (const cell of cells) assert.match(cell, /<span lang="en">[\d,]+<\/span><span lang="pt-BR">[\d.]+<\/span>/);
});

test('o footer de todas as páginas diz "made in Brazil" e mantém nota em EN e PT-BR', () => {
  for (const path of allHtmlPaths) {
    const html = readDistHtml(path);
    const footer = html.match(/<footer[^>]*class="site-footer"[\s\S]*?<\/footer>/)?.[0] ?? '';
    assert.ok(footer, `footer ausente em ${path}`);
    assert.match(footer, /class="site-footer__origin"[\s\S]*made in Brazil/, `"made in Brazil" ausente do footer em ${path}`);
    assert.doesNotMatch(footer, /by Brasil/, `"by Brasil" repetido no footer em ${path}`);
    assert.match(footer, /lang="en">[^<]*made in Brazil/);
    assert.match(footer, /lang="pt-BR">[^<]*feito no Brasil/);
    assert.match(footer, /MIT/);
  }
});

test('todas as páginas trazem skip link para #content e main focável', () => {
  for (const path of allHtmlPaths) {
    const html = readDistHtml(path);
    assert.match(html, /<a[^>]+class="skip-link"[^>]+href="#content"/, `skip link ausente em ${path}`);
    assert.match(html, /<main[^>]*\bid="content"[^>]*tabindex="-1"/, `main#content ausente em ${path}`);
  }
});

test('o mascote usa /mascot-tupi.svg como imagem decorativa em todas as páginas', () => {
  assert.ok(existsSync(join(distDir, 'mascot-tupi.svg')), 'mascot-tupi.svg não copiado para dist/');
  for (const path of allHtmlPaths) {
    const html = readDistHtml(path);
    const images = html.match(/<img[^>]+src="\/mascot-tupi\.svg"[^>]*>/g) ?? [];
    assert.ok(images.length > 0, `mascot-tupi.svg não referenciado em ${path}`);
    for (const img of images) {
      assert.match(img, /alt=""/, `alt vazio ausente em ${path}`);
      assert.match(img, /aria-hidden="true"/, `aria-hidden ausente em ${path}`);
      assert.match(img, /focusable="false"/, `focusable="false" ausente em ${path}`);
    }
    for (const svg of html.match(/<svg[\s\S]*?<\/svg>/g) ?? []) {
      if (/role="img"/.test(svg)) {
        assert.match(svg, /<title[^>]*>/, `SVG com role="img" sem <title> em ${path}`);
        continue;
      }
      assert.match(svg, /aria-hidden="true"/, `SVG inline sem aria-hidden em ${path}`);
      // Páginas do UiLayout usam os ícones do Tupik UI, que não trazem focusable.
      if (!uiLayoutPaths.includes(path)) assert.match(svg, /focusable="false"/, `SVG inline sem focusable em ${path}`);
    }
  }
});

test('cada página possui exatamente um h1', () => {
  for (const path of allHtmlPaths) {
    const headings = readDistHtml(path).match(/<h1[\s>]/g) ?? [];
    assert.equal(headings.length, 1, `esperado um único h1 em ${path}, encontrados ${headings.length}`);
  }
});

test('o CSS define :focus-visible e respeita prefers-reduced-motion', () => {
  const css = readDistCss();
  assert.match(css, /:focus-visible/);
  assert.match(css, /@media\s*\(prefers-reduced-motion\s*:\s*reduce\)/);
});

test('o foco do código não é cortado pelo overflow do bloco', () => {
  const css = readDistCss();
  const ring = ruleBody(css, ':focus-visible') ?? '';
  assert.match(ring, /outline:2px solid var\(--tk-primary\)/);
  const pre = ruleBody(css, '.code-block pre:focus-visible') ?? '';
  assert.match(pre, /outline-offset:-2px/);
  assert.match(css, /\.code-block:has\(pre:focus-visible\)\{[^}]*border-color:var\(--tk-primary\)/);
});

test('o corpo usa Archivo e código/labels usam IBM Plex Mono', () => {
  const css = readDistCss();
  const tokensCss = readTokensCss();
  assert.match(tokensCss.match(/--tk-font-sans:\s*([^;]+);/)?.[1] ?? '', /['"]?Archivo['"]?\s*,/);
  assert.match(tokensCss.match(/--tk-font-mono:\s*([^;]+);/)?.[1] ?? '', /['"]?IBM Plex Mono['"]?\s*,/);
  const body = css.match(/(?:^|\})body\{([^}]*)\}/)?.[1] ?? '';
  assert.match(body, /font-family:var\(--tk-font-sans\)/);
  assert.match(body, /background-color:var\(--tk-canvas\)/);
  assert.match(body, /color:var\(--tk-fg\)/);
  assert.match(css, /(?:^|\})code(?:,[^{]*)?\{[^}]*font-family:var\(--tk-font-mono\)/);
  // A badge do shell é escopada ao cabeçalho: .badge solta é a classe de demonstração do @tupik/ui em /ui.
  assert.match(ruleBody(css, '.site-header .badge') ?? '', /font-family:var\(--tk-font-mono\)/);
});

test('as fontes self-hosted e a licença OFL são publicadas em dist/fonts', () => {
  for (const file of ['fonts/archivo-latin.woff2', 'fonts/ibm-plex-mono-latin.woff2', 'fonts/OFL.txt']) {
    assert.ok(existsSync(join(distDir, file)), `${file} ausente de dist/`);
    assert.ok(readFileSync(join(distDir, file)).length > 1000, `${file} vazio ou truncado`);
  }
  const css = readDistCss();
  const archivo = css.match(/@font-face\{[^}]*font-family:\s*['"]?Archivo['"]?[^}]*\}/)?.[0] ?? '';
  assert.ok(archivo, '@font-face de Archivo ausente');
  assert.match(archivo, /src:url\(\/fonts\/archivo-latin\.woff2\)/);
  assert.match(archivo, /font-display:swap/);
  const mono = css.match(/@font-face\{[^}]*font-family:\s*['"]?IBM Plex Mono['"]?[^}]*\}/)?.[0] ?? '';
  assert.ok(mono, '@font-face de IBM Plex Mono ausente');
  assert.match(mono, /src:url\(\/fonts\/ibm-plex-mono-latin\.woff2\)/);
  assert.match(mono, /font-display:swap/);
  assert.match(readDistHtml('index.html'), /<link[^>]+rel="preload"[^>]+href="\/fonts\/archivo-latin\.woff2"/);
});

test('shell único: @font-face, .visually-hidden e .skip-link definidos uma vez no CSS servido', () => {
  const css = readDistCss();
  const families = [...css.matchAll(/@font-face\{[^}]*font-family:\s*['"]?([^;}]+?)['"]?(?:;|,|\})[^}]*\}/g)].map((m) => m[1]);
  assert.deepEqual([...new Set(families)].sort(), ['Archivo', 'IBM Plex Mono'], 'famílias de fonte servidas divergentes');
  assert.equal(families.length, 2, `@font-face deve existir uma vez por família (veio: ${families.join(', ')})`);
  assert.equal((css.match(/\.visually-hidden\{/g) ?? []).length, 1, '.visually-hidden definido mais de uma vez');
  assert.equal((css.match(/\.skip-link\{/g) ?? []).length, 1, '.skip-link definido mais de uma vez ou ausente');
});

test('header único: /, /docs/, /metrics/ e /ui/ compartilham site-header, idioma e tema idênticos', () => {
  const paths = ['index.html', 'docs/index.html', 'metrics/index.html', 'ui/index.html'];
  const headerOf = (path) => readDistHtml(path).match(/<header[^>]*class="site-header"[\s\S]*?<\/header>/)?.[0] ?? '';
  const normalize = (markup) => markup.replace(/data-astro-cid[^=\s]*(\s*=\s*"[^"]*")?/g, '').replace(/\s+/g, ' ').trim();
  const langOf = (header) => header.match(/<div[^>]*class="lang-switch"[\s\S]*?<\/div>/)?.[0] ?? '';
  const themeOf = (header) => header.match(/<button[^>]+data-theme-toggle[\s\S]*?<\/button>/)?.[0] ?? '';
  const headers = paths.map(headerOf);
  headers.forEach((header, i) => assert.ok(header, `site-header ausente em ${paths[i]}`));
  const lang = normalize(langOf(headers[0]));
  const theme = normalize(themeOf(headers[0]));
  assert.ok(lang && theme, 'idioma/tema ausentes do header da home');
  headers.forEach((header, i) => {
    assert.equal(normalize(langOf(header)), lang, `seletor de idioma divergente em ${paths[i]}`);
    assert.equal(normalize(themeOf(header)), theme, `toggle de tema divergente em ${paths[i]}`);
  });
  // A busca é global desde a Task 4: o mesmo campo aparece nas quatro seções.
  headers.forEach((header, i) => assert.match(header, /docs-search-input/, `busca ausente do header de ${paths[i]}`));
});

test('footer único: o site-footer do shell serve /ui com os links do showcase', () => {
  const footer = readDistHtml('ui/index.html').match(/<footer[^>]*class="site-footer"[\s\S]*?<\/footer>/)?.[0] ?? '';
  assert.ok(footer, 'site-footer ausente em /ui/');
  assert.match(footer, /class="site-footer__origin"[\s\S]*made in Brazil/, 'origem ausente do footer de /ui/');
  assert.match(footer, /href="\/ui\/llms\.txt"/, 'link para agentes ausente do footer de /ui/');
  assert.match(footer, /href="\/ui\/docs\/getting-started\/"/, 'link de entrada do showcase ausente do footer de /ui/');
});

test('/ui carrega as regras do shell (fontes, skip link) sem o CSS das páginas principais', () => {
  const hrefs = [...readDistHtml('ui/index.html').matchAll(/<link[^>]+href="(\/_astro\/[^"]+\.css)"/g)].map((m) => m[1]);
  assert.ok(hrefs.length > 0, 'nenhum CSS _astro ligado em /ui/');
  const served = hrefs.map((href) => readFileSync(join(distDir, href), 'utf8')).join('\n');
  assert.match(served, /\.skip-link\{/, '.skip-link ausente do CSS servido em /ui/');
  assert.equal((served.match(/@font-face/g) ?? []).length, 2, '/ui deve definir as duas fontes uma vez');
  assert.doesNotMatch(served, /\.docs-shell\{/, 'CSS das docs principais vazou para /ui/');
});

test('alvos de toque (pointer: coarse): cada seletor pré-shell mantém a regra e docs voltam a display:flex', () => {
  const css = readDistCss();
  const coarse = mediaBlocks(css, 'pointer:\\s*coarse');
  assert.ok(coarse, '@media (pointer: coarse) ausente do CSS servido');
  assert.match(coarse, /min-height:2\.75rem/, 'alvos de 44px ausentes no coarse');
  // Nenhum seletor do bloco coarse original pode sumir na divisão base.css/shell.css.
  for (const sel of ['.site-nav a', '.lang-switch__btn', '.theme-switch__btn', '.terminal__copy', '.docs-nav__summary', '.docs-sidebar a', '.docs-toc__link', '.docs-search__input']) {
    assert.ok(coarse.includes(`${sel},`) || coarse.includes(`${sel}{`), `${sel} sem regra coarse no CSS servido`);
  }
  // docs.css define .docs-sidebar a/.docs-toc__link como block; no coarse, o display:flex
  // (depois do inline-flex, mesma especificidade) devolve a linha inteira como alvo de 44px.
  const flexAt = coarse.search(/\.docs-sidebar a,\.docs-toc__link\{display:flex\}/);
  assert.ok(flexAt >= 0, 'display:flex de .docs-sidebar a/.docs-toc__link ausente no coarse');
  assert.ok(coarse.indexOf('display:inline-flex') < flexAt, 'display:flex precisa vir depois do inline-flex no coarse');
});

// Remoção do fundo fixo: nenhuma camada decorativa fixa/atrás do conteúdo;
// as seções assentam no fundo normal da página e rolam com o conteúdo.
test('nenhuma página rende o mapa de circuito fixo nem camada .site-background', () => {
  const css = readDistCss();
  assert.doesNotMatch(css, /\.site-background/, 'CSS não deve definir .site-background');
  assert.doesNotMatch(css, /position:fixed[^{]*inset:0/, 'camada decorativa fixa presente no CSS');
  for (const path of allHtmlPaths) {
    const html = readDistHtml(path);
    assert.doesNotMatch(html, /site-background|data-circuit-map/, `fundo fixo presente em ${path}`);
  }
});

test('não há grade decorativa .section--data atrás do conteúdo das seções', () => {
  const css = readDistCss();
  assert.doesNotMatch(css, /\.section--data/, 'CSS não deve definir .section--data');
  assert.doesNotMatch(readDistHtml('index.html'), /section--data/, 'home não deve marcar seção com .section--data');
});

test('docs: o menu lateral assenta no fundo contínuo da página, sem superfície própria', () => {
  const css = readDistCss();
  const sidebar = ruleBody(css, '.docs-sidebar') ?? '';
  assert.ok(sidebar, '.docs-sidebar ausente do CSS servido');
  assert.doesNotMatch(sidebar, /background:/, 'menu lateral não deve ter fundo próprio (fundo contínuo)');
  assert.match(sidebar, /scrollbar-width:thin/, 'scrollbar do menu lateral deve ser fina');
  assert.match(css, /\.docs-sidebar::-webkit-scrollbar[^{]*\{[^}]*width:6px/, 'scrollbar webkit do menu deve ter 6px');
});

test('os grids colapsam em uma coluna em telas compactas (até 52rem)', () => {
  const css = readDistCss();
  const mobile = mediaBlocks(css, 'max-width:\\s*40rem');
  assert.ok(mobile, 'media query de 40rem ausente');
  assert.ok(!mobile.includes('@media'), 'blocos de mídia aninhados');
  const compact = [mobile, mediaBlocks(css, 'max-width:\\s*52rem')].join('\n');
  const singleColumn = compact.match(/[^{}]+\{[^}]*grid-template-columns:\s*(?:minmax\(0,\s*1fr\)|1fr)[^}]*\}/g) ?? [];
  for (const selector of ['.metrics__grid', '.landing-stack-layer', '.docs-index__columns']) {
    assert.ok(singleColumn.some((rule) => rule.includes(selector)), `coluna única ausente para ${selector}`);
  }
  // Hero e vitrine de código só viram uma coluna em 64rem: abaixo disso o diagrama ao lado do texto fica ilegível.
  const tablet = mediaBlocks(css, 'max-width:\\s*64rem');
  for (const selector of ['.landing-hero-grid', '.landing-showcase']) {
    assert.match(tablet, new RegExp(`\\${selector}\\{[^}]*grid-template-columns:\\s*minmax\\(0,\\s*1fr\\)`), `coluna única ausente para ${selector} em 64rem`);
  }
});

// ---------------------------------------------------------------------------
// Sistema único de tokens --tk-* + tema claro (redesign, fatia 1)
// Fonte única: packages/ui/ui.config.mjs -> tokens.css publicado do @tupik/ui.
// O site principal consome esses tokens direto (sem camada de aliases); tema
// claro/escuro via [data-theme] com toggle persistido em localStorage.
// ---------------------------------------------------------------------------

/** CSS de tokens publicado do @tupik/ui (dist/ui/assets/tokens.css), gerado de ui.config.mjs. */
function readTokensCss() {
  const file = join(distDir, 'ui', 'assets', 'tokens.css');
  assert.ok(existsSync(file), 'tokens.css do @tupik/ui ausente em dist/ui/assets (build dos pacotes ui antes do site)');
  return readFileSync(file, 'utf8');
}

/** Declarações UI de um bloco CSS sem aninhamento (chaves sem o prefixo --tk-). */
function cssDecls(text) {
  return Object.fromEntries([...text.matchAll(/--tk-([\w-]+):\s*([^;]+);/g)].map((match) => [match[1], match[2].trim()]));
}

/** Blocos do tokens.css publicado: raiz (degraus fixos), preset signal, dinâmicos, temas light/dark. */
function tkBlocks(css) {
  const seg = (from) => {
    const start = css.indexOf(from);
    assert.ok(start >= 0, `bloco "${from}" ausente do tokens.css publicado`);
    const end = css.indexOf('}', start + from.length);
    return css.slice(start + from.length, end);
  };
  return {
    root: cssDecls(seg(':root {')),
    presetSignal: cssDecls(seg('[data-brand="signal"] {')),
    dynamic: cssDecls(seg(':root, [data-brand] {')),
    light: cssDecls(seg(':root, [data-theme="light"], [data-brand] {')),
    dark: cssDecls(seg('[data-theme="dark"], [data-theme="dark"] [data-brand] {')),
  };
}

/**
 * Resolve valores --tk-* de um tema a partir dos blocos publicados: segue
 * var(--tk-*) até o valor final e avalia calc(var(--tk-x) * n) dos degraus dinâmicos.
 */
function tkResolver(blocks, theme) {
  const vars = { ...blocks.root, ...blocks.dynamic, ...blocks.presetSignal, ...(theme === 'dark' ? blocks.dark : blocks.light) };
  const numeric = (name) => {
    assert.ok(vars[name] !== undefined, `--tk-${name} ausente no tema ${theme}`);
    return Number(vars[name]);
  };
  const evalPart = (part) => {
    const calc = part.trim().match(/^calc\((.+)\)$/);
    if (calc) {
      const factors = calc[1].replace(/var\(--tk-([\w-]+)\)/g, (_, name) => numeric(name)).split('*').map((f) => Number(f.trim()));
      assert.ok(factors.every(Number.isFinite), `calc não resolvido: ${part}`);
      return factors.reduce((a, b) => a * b, 1);
    }
    const ref = part.trim().match(/^var\(--tk-([\w-]+)\)$/);
    return ref ? numeric(ref[1]) : Number(part.trim());
  };
  const resolve = (name) => {
    const seen = [];
    let current = name;
    for (;;) {
      assert.ok(!seen.includes(current), `var() circular em --tk-${current}`);
      seen.push(current);
      assert.ok(vars[current] !== undefined, `--tk-${current} ausente no tema ${theme}`);
      const ref = vars[current].match(/^var\(--tk-([\w-]+)\)$/);
      if (!ref) return vars[current];
      current = ref[1];
    }
  };
  const oklch = (name) => {
    const value = resolve(name);
    const match = value.match(/^oklch\((.*)\)$/s);
    assert.ok(match, `--tk-${name} não é um oklch resolvível: ${value}`);
    const [main, alpha] = match[1].split('/');
    // Divide L/C/H respeitando parênteses (calc(var(--tk-x) * n) contém espaços).
    const parts = [];
    let depth = 0;
    let current = '';
    for (const ch of main) {
      if (ch === '(') depth += 1;
      if (ch === ')') depth -= 1;
      if (depth === 0 && /\s/.test(ch)) {
        if (current) parts.push(current);
        current = '';
      } else {
        current += ch;
      }
    }
    if (current) parts.push(current);
    const [l, c, h] = parts.map(evalPart);
    return { l, c, h, a: alpha === undefined ? 1 : Number(alpha.trim()) };
  };
  return { resolve, oklch };
}

/** OKLCH -> canais lineares sRGB (com clip de gamut), como o navegador renderiza. */
function oklchLinear({ l, c, h }) {
  const rad = (h * Math.PI) / 180;
  const a = c * Math.cos(rad);
  const b = c * Math.sin(rad);
  const l_ = l + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = l - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = l - 0.0894841775 * a - 1.2914855480 * b;
  const [linearL, linearM, linearS] = [l_ ** 3, m_ ** 3, s_ ** 3];
  return [
    4.0767416621 * linearL - 3.3077115913 * linearM + 0.2309699292 * linearS,
    -1.2684380046 * linearL + 2.6097574011 * linearM - 0.3413193965 * linearS,
    -0.0041960863 * linearL - 0.7034186147 * linearM + 1.7076147010 * linearS,
  ].map((v) => Math.min(1, Math.max(0, v)));
}

function linearLuminance([r, g, b]) {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function luminanceRatio(first, second) {
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}

/** Contraste WCAG entre dois tokens resolvidos; o fg pode ter alpha (compõe sobre o bg). */
function tkContrast(tk, fgName, bgName) {
  const fg = tk.oklch(fgName);
  const bgLinear = oklchLinear(tk.oklch(bgName));
  const fgLinear = oklchLinear(fg).map((v, i) => fg.a * v + (1 - fg.a) * bgLinear[i]);
  return luminanceRatio(linearLuminance(fgLinear), linearLuminance(bgLinear));
}

test('home, docs, métricas e /ui referenciam o toggle de tema [data-theme-toggle]', () => {
  for (const path of ['index.html', 'framework/index.html', 'pages/index.html', 'docs/index.html', 'metrics/index.html']) {
    const html = readDistHtml(path);
    const header = html.match(/<header[^>]*class="site-header"[\s\S]*?<\/header>/)?.[0] ?? '';
    assert.match(header, /<button[^>]+data-theme-toggle/, `toggle de tema ausente do header em ${path}`);
    assert.match(html, /<html[^>]*data-theme="dark"/, `data-theme inicial (escuro) ausente em ${path}`);
    assert.match(html, /tupik-theme/, `script de tema antes do paint ausente em ${path}`);
    // UiLayout carrega ui.css (com os tokens --tk-*); as páginas de docs carregam tokens.css.
    const tokensFile = uiLayoutPaths.includes(path) ? 'ui\\.css' : 'tokens\\.css';
    assert.match(html, new RegExp(`/ui/assets/${tokensFile}`), `tokens --tk-* não carregados em ${path}`);
    assert.match(html, /\/ui\/assets\/ui\.js/, `ui.js (comportamento do toggle) não carregado em ${path}`);
  }
  const ui = readDistHtml('ui/index.html');
  assert.match(ui, /<button[^>]+data-theme-toggle/, 'toggle de tema ausente em /ui/');
  assert.match(ui, /data-theme="dark"/);
  assert.match(ui, /data-brand="signal"/);
  // Os dois layouts leem a escolha salva do mesmo jeito, incluindo "auto".
  for (const path of ['index.html', 'ui/index.html']) {
    assert.match(readDistHtml(path), /saved === 'auto'/, `script de tema sem "auto" em ${path}`);
  }
});

test('nenhum consumidor do site usa a camada de aliases removida (só --tk-* direto)', () => {
  const removed = [
    'ink-raised', 'ink', 'paper', 'muted', 'signal-deep', 'signal', 'charge',
    'line-strong', 'line', 'code-ink', 'glow', 'shadow', 'font-body', 'font-mono',
    'measure', 'text-xs', 'text-sm', 'text-base',
    'radius-pill', 'radius-xs', 'radius-sm', 'radius-md', 'radius',
    'space-1', 'space-2', 'space-3', 'space-4', 'space-5', 'space-6', 'space-7', 'space-8',
  ];
  const pattern = new RegExp(`var\\(--(?:${removed.join('|')})(?=[,)])`);
  const srcDir = join(docsDir, 'src');
  const files = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(css|astro|ts|mjs)$/.test(entry.name)) files.push(full);
    }
  };
  walk(srcDir);
  assert.ok(files.length > 20, 'varredura de src/ vazia');
  for (const file of files) {
    assert.doesNotMatch(readFileSync(file, 'utf8'), pattern, `alias removido ainda consumido em ${file.replace(docsDir, 'apps/docs')}`);
  }
  assert.ok(!existsSync(join(srcDir, 'styles', 'tokens.css')), 'tokens.css (camada de aliases) não deveria existir');
});

test('nenhum hex de marca fora de ui.config.mjs aparece nos CSS do site', () => {
  // Escopo: valores de marca nos CSS do próprio site; neutros (#000 etc.) podem ficar
  // onde são semântica (máscara de grade). A fonte dos hex de marca antigos é proibida.
  const brandHexes = ['#060b14', '#0b1422', '#22344d', '#476b99', '#eaf2ff', '#91a6c0', '#38d9ff', '#0a6f96', '#ffc857'];
  const stylesDir = join(docsDir, 'src', 'styles');
  for (const name of readdirSync(stylesDir).filter((n) => n.endsWith('.css'))) {
    const css = readFileSync(join(stylesDir, name), 'utf8').toLowerCase();
    for (const hex of brandHexes) {
      assert.ok(!css.includes(hex), `${hex} (marca antiga) ainda presente em src/styles/${name}`);
    }
    for (const [, hex] of css.matchAll(/#([0-9a-f]{3,8})\b/g)) {
      const rgbHex = hex.length === 3 || hex.length === 4 ? [...hex.slice(0, 3)].map((c) => c + c).join('') : hex.slice(0, 6);
      const [r, g, b] = [0, 2, 4].map((i) => parseInt(rgbHex.slice(i, i + 2), 16));
      const spread = Math.max(r, g, b) - Math.min(r, g, b);
      assert.ok(spread <= 8, `hex não neutro #${hex} em src/styles/${name}; cor de marca só em ui.config.mjs`);
    }
  }
});

test('contraste AA dos pares de texto/fg sobre canvas/surface nos dois temas (tokens resolvidos)', () => {
  const blocks = tkBlocks(readTokensCss());
  const css = readDistCss();
  for (const theme of ['light', 'dark']) {
    const tk = tkResolver(blocks, theme);
    for (const [fg, bg] of [['fg', 'canvas'], ['fg', 'surface'], ['fg-muted', 'canvas'], ['fg-muted', 'surface']]) {
      const ratio = tkContrast(tk, fg, bg);
      assert.ok(ratio >= 4.5, `${theme}: --tk-${fg} sobre --tk-${bg} = ${ratio.toFixed(2)} (mínimo 4.5)`);
    }
    // Texto de destaque do site = --tk-primary: no claro resolve para brand-700
    // (degrau de texto AA, nunca o vibrante); no escuro, brand-500.
    assert.equal(tk.resolve('primary'), tk.resolve(theme === 'light' ? 'brand-700' : 'brand-500'), `${theme}: --tk-primary resolve para o degrau esperado`);
    for (const bg of ['canvas', 'surface']) {
      const ratio = tkContrast(tk, 'primary', bg);
      assert.ok(ratio >= 4.5, `${theme}: --tk-primary sobre --tk-${bg} = ${ratio.toFixed(2)} (mínimo 4.5)`);
    }
    // Fronteira de controle (--tk-border-strong) >= 3:1 sobre o canvas nos dois temas.
    const lineRatio = tkContrast(tk, 'border-strong', 'canvas');
    assert.ok(lineRatio >= 3, `${theme}: --tk-border-strong sobre --tk-canvas = ${lineRatio.toFixed(2)} (mínimo 3)`);
    // Texto claro sobre o fundo profundo brand-800 (skip-link, idioma ativo): on-primary.
    const deepRatio = tkContrast(tk, 'on-primary', 'brand-800');
    assert.ok(deepRatio >= 4.5, `${theme}: --tk-on-primary sobre --tk-brand-800 = ${deepRatio.toFixed(2)} (mínimo 4.5)`);
    // CTA âmbar: texto escuro sobre warning-500 nos dois temas.
    const primary = ruleBody(css, '.button--primary') ?? '';
    assert.match(primary, /color:var\(--tk-neutral-950\)/, `${theme}: texto do CTA âmbar deve ser --tk-neutral-950`);
    const chargeRatio = tkContrast(tk, 'neutral-950', 'warning-500');
    assert.ok(chargeRatio >= 4.5, `${theme}: texto sobre --tk-warning-500 = ${chargeRatio.toFixed(2)} (mínimo 4.5)`);
  }
});

// ---------------------------------------------------------------------------
// Paleta e contraste
// ---------------------------------------------------------------------------

/** Corpo da regra CSS emitida com o seletor exato informado. */
function ruleBody(css, selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return css.match(new RegExp(`(?:^|\\})\\s*${escaped}\\{([^}]*)\\}`))?.[1];
}

/** Concatena todos os blocos @media correspondentes, com chaves balanceadas. */
function mediaBlocks(css, query) {
  const blocks = [];
  const opener = new RegExp('@media' + '\\s*\\(\\s*' + query + '\\s*\\)\\s*\\{', 'g');
  for (const match of css.matchAll(opener)) {
    let depth = 0;
    const start = match.index + match[0].length - 1;
    for (let index = start; index < css.length; index += 1) {
      if (css[index] === '{') depth += 1;
      else if (css[index] === '}') {
        depth -= 1;
        if (depth === 0) {
          blocks.push(css.slice(start, index + 1));
          break;
        }
      }
    }
  }
  return blocks.join('\n');
}

/** Declarações `color` (não `text-decoration-color`, não `border-color`). */
function hasColor(body, variable) {
  return new RegExp(`(?:^|;)color:var\\(--${variable}\\)`).test(body);
}

test('o CSS do site consome os tokens --tk-* direto, sem camada de aliases', () => {
  const css = readDistCss();
  // Consumidores apontam para os semânticos publicados (não para --ink/--signal/--charge…).
  assert.match(css, /\.skip-link\{[^}]*background:var\(--tk-brand-800\)/);
  assert.match(css, /\.button--primary\{[^}]*background:var\(--tk-warning-500\)/);
  assert.match(css, /border:1px solid var\(--tk-border-strong\)/);
  assert.match(css, /border-top:1px solid var\(--tk-border\)/);
  // O tom de código deriva de primary+fg do tema, sem hex de marca.
  assert.match(css, /\.tok-string\{[^}]*color:color-mix\(in oklch,\s*var\(--tk-primary\)\s*60%,\s*var\(--tk-fg\)\)/);
  const removed = 'ink-raised|ink|paper|muted|signal-deep|signal|charge|line-strong|line|code-ink|glow|shadow|font-body|font-mono|measure|text-xs|text-sm|text-base|radius-pill|radius-xs|radius-sm|radius-md|radius|space-[0-9]';
  assert.doesNotMatch(css, new RegExp(`var\\--(?:${removed})(?=[,)])`), 'alias removido ainda presente no CSS emitido');
  assert.doesNotMatch(css, /#060b14|#0b1422|#22344d|#476b99|#eaf2ff|#91a6c0|#38d9ff|#0a6f96|#ffc857/i, 'hex de marca antigo no CSS emitido');
});

test('links e botões usam --tk-fg; o âmbar fica restrito à métrica principal', () => {
  const css = readDistCss();
  const link = ruleBody(css, 'a');
  assert.ok(link && hasColor(link, 'tk-fg'), 'a deve usar --tk-fg');
  assert.match(link, /text-decoration-color:var\(--tk-primary\)/);

  const primary = ruleBody(css, '.button--primary');
  assert.ok(primary);
  assert.match(primary, /color:var\(--tk-neutral-950\)/);
  assert.match(primary, /background:var\(--tk-warning-500\)/);
  const primaryHover = ruleBody(css, '.button--primary:hover');
  assert.ok(primaryHover && hasColor(primaryHover, 'tk-canvas'));
  assert.match(primaryHover, /background:var\(--tk-fg\)/);

  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)];
  for (const [, selector, body] of rules.filter(([, , body]) => hasColor(body, 'tk-warning-500'))) {
    assert.match(selector, /\.metric__value/, `âmbar em texto comum: ${selector.trim()}`);
  }
  assert.equal(rules.filter(([, , body]) => hasColor(body, 'tk-brand-800')).length, 0);
  const metric = ruleBody(css, '.metric__value');
  assert.match(metric ?? '', /font-size:1\.5rem/);
  assert.match(metric ?? '', /font-weight:700/);
  // A exceção do âmbar é texto GRANDE (1,5rem/700 acima): AA para texto grande exige >= 3:1 sobre o canvas.
  const blocks = tkBlocks(readTokensCss());
  for (const theme of ['light', 'dark']) {
    const tk = tkResolver(blocks, theme);
    const ratio = tkContrast(tk, 'warning-500', 'canvas');
    assert.ok(ratio >= 3, `${theme}: âmbar da métrica sobre --tk-canvas = ${ratio.toFixed(2)} (mínimo 3 para texto grande)`);
  }
});

test('os pares de cores usados em texto atendem AA', () => {
  const css = readDistCss();
  const blocks = tkBlocks(readTokensCss());
  for (const theme of ['light', 'dark']) {
    const tk = tkResolver(blocks, theme);
    // --tk-fg/--tk-fg-muted sobre --tk-canvas/--tk-surface.
    for (const [fg, bg] of [['fg', 'canvas'], ['fg', 'surface'], ['fg-muted', 'canvas'], ['fg-muted', 'surface']]) {
      assert.ok(tkContrast(tk, fg, bg) >= 4.5, `${theme}: --tk-${fg} sobre --tk-${bg}`);
    }
    // Texto claro sobre o fundo profundo brand-800 (skip-link, seleção, idioma ativo).
    assert.ok(tkContrast(tk, 'on-primary', 'brand-800') >= 4.5, `${theme}: on-primary sobre --tk-brand-800`);
    // Texto escuro sobre o âmbar do CTA.
    assert.ok(tkContrast(tk, 'neutral-950', 'warning-500') >= 4.5, `${theme}: texto sobre --tk-warning-500`);
    // --tk-border-strong como fronteira de controle: >= 3:1 sobre o canvas.
    assert.ok(tkContrast(tk, 'border-strong', 'canvas') >= 3, `${theme}: --tk-border-strong sobre --tk-canvas`);
  }
  for (const selector of ['.button', '.terminal__copy', '.lang-switch', '.docs-pager__link', '.docs-index__item']) {
    assert.match(ruleBody(css, selector) ?? '', /border:1px solid var\(--tk-border-strong\)/, `${selector} deve usar --tk-border-strong`);
  }
});

// ---------------------------------------------------------------------------
// Claims: só métricas medidas
// ---------------------------------------------------------------------------

test('nenhuma página publica métricas não verificadas nem zero-copy', () => {
  const forbidden = [
    /<\s*1[.,]8\s*ms/i,
    /&lt;\s*1[.,]8\s*ms/i,
    /185\s*k/i,
    /185[.,]000/,
    /11[.,]4\s*kB/i,
    /100\s*%\s*(?:de\s*)?pari/i,
    /100\s*%\s*parity/i,
    // 85k req/s é meta do RFC e só pode aparecer na faixa data-target da home;
    // fora dela continua proibido como resultado medido.
    /85\s*k\s*req/i,
    /85[.,]000/,
    // Throughput medido pode ser publicado; acima de 30k só o ≈ 68k de
    // serve({ workers: 4 }) foi medido (docs/PROGRESS.md, Fase 7).
    /(?:3[0-9]|[4-57-9][0-9]|6[0-79]|[1-9][0-9]{2,})\s*k\s*req\/s/i,
    /zero-copy/i,
  ];
  for (const path of allHtmlPaths) {
    const html = readDistHtml(path);
    const visible = withoutTargets(html);
    for (const pattern of forbidden) {
      assert.doesNotMatch(visible, pattern, `claim não verificado ${pattern} em ${path}`);
    }
  }
});

// ---------------------------------------------------------------------------
// Home
// ---------------------------------------------------------------------------

test('home da família: um único h1, faixa de números e chamada final', () => {
  const html = readDistHtml('index.html');
  assert.equal((html.match(/<h1[\s>]/g) ?? []).length, 1, 'a home deve ter um único h1');
  assert.match(html, /<section[^>]*class="section-sm landing-facts"/, 'faixa de números ausente');
  assert.ok((html.match(/<li class="metric"/g) ?? []).length > 0, 'faixa de números sem itens');
  assert.match(html, /<div class="cta-band cta-band-brand[^"]*"/, 'chamada final (cta-band) ausente');
  assert.match(html, /<a class="btn btn-inverse btn-lg" href="\/docs\/quickstart\/"/, 'botão da chamada final ausente');
});

test('home da família: cada produto é um cartão que linka /framework/, /pages/ e /ui/', () => {
  const html = readDistHtml('index.html');
  const cards = [...html.matchAll(/<article[^>]*data-product="([a-z]+)"[\s\S]*?<\/article>/g)].map((match) => ({ id: match[1], markup: match[0] }));
  assert.deepEqual(cards.map((card) => card.id), ['framework', 'pages', 'ui']);
  for (const [id, href] of [['framework', '/framework/'], ['pages', '/pages/'], ['ui', '/ui/']]) {
    const card = cards.find((item) => item.id === id);
    assert.match(card.markup, new RegExp(`<a class="card-link" href="${href}">`), `cartão ${id} sem link para ${href}`);
  }
});

test('framework: hero com diagrama do mascote, headline em duas linhas e CTAs em EN e PT-BR', () => {
  const html = readDistHtml('framework/index.html');
  const hero = html.match(/<section[^>]*class="hero landing-hero[\s\S]*?<\/section>/)?.[0] ?? '';
  assert.ok(hero, 'hero ausente');
  const diagram = hero.match(/<svg[^>]*class="router-diagram"[\s\S]*?<\/svg>/)?.[0] ?? '';
  assert.ok(diagram, 'diagrama inline do roteador ausente');
  assert.match(diagram, /aria-hidden="true"/);
  assert.match(diagram, /focusable="false"/);
  for (const route of ['/health', '/users/:id', '*path']) {
    assert.ok(diagram.includes('>' + route + '<'), 'rota ' + route + ' ausente do diagrama');
  }
  assert.doesNotMatch(diagram, /#0a0f1c|#0176d3|#165a84/i, 'diagrama com cor de marca antiga');
  assert.equal((diagram.match(/class="router-diagram__trace"/g) ?? []).length, 1, 'traço único ausente');
  assert.match(diagram, /<g class="radix-seg is-on" data-seg="\/">\s*<g class="router-diagram__input"[^>]*>[\s\S]*?router-diagram__mascot-bolt/, 'mascote ausente como nó de entrada do diagrama');
  const title = hero.match(/<h1[^>]*>[\s\S]*?<\/h1>/)?.[0] ?? '';
  assert.match(title, /<span lang="en">Secure by construction\.<\/span><span lang="pt-BR">Seguro por construção\.<\/span>/, 'primeira linha do título ausente');
  assert.match(title, /<span lang="en">Even when AI writes the code\.<\/span><span lang="pt-BR">Mesmo com código escrito por IA\.<\/span>/, 'linha em destaque do título ausente');
  assert.doesNotMatch(hero, /hero__accent|hero__frame|hero__corner/, 'moldura ou destaque antigo do hero');
  assert.match(hero, /<a[^>]+href="\/docs\/quickstart\/"[^>]*>\s*<span lang="en">Get started<\/span><span lang="pt-BR">Começar<\/span>/);
  assert.match(hero, /<a[^>]+href="\/docs\/security\/"[^>]*><span lang="en">Security model<\/span><span lang="pt-BR">Modelo de segurança<\/span>/);
  assert.match(hero, /<h1 class="display landing-title"/, 'h1 do hero ausente');
  for (const topic of ['access', 'audit', 'fuzz', 'lint']) {
    assert.ok(textInLang(hero, 'en').toLowerCase().includes(topic), `hero não cita ${topic}`);
  }
  assert.doesNotMatch(readDistCss(), /background-clip:\s*text/i, 'nenhum texto deve ser recortado por gradiente');
});

test('framework: o diagrama tem caption visível e descrição acessível completas', () => {
  const html = readDistHtml('framework/index.html');
  const hero = html.match(/<section[^>]*class="hero landing-hero[\s\S]*?<\/section>/)?.[0] ?? '';
  const figure = hero.match(/<figure class="hero__art">[\s\S]*?<\/figure>/)?.[0] ?? '';
  assert.ok(figure, 'figura do diagrama ausente');
  assert.match(figure, /<svg[\s\S]*?<\/svg>\s*<figcaption class="hero__caption">/, 'figcaption deve seguir o SVG');
  assert.match(figure, /<\/figcaption>\s*<\/figure>/, 'figcaption deve ser o último filho da figura');
  const caption = figure.match(/<figcaption class="hero__caption">[\s\S]*?<\/figcaption>/)?.[0] ?? '';
  assert.ok(caption, 'hero__caption ausente');
  const hiddenStart = caption.indexOf('<span class="visually-hidden">');
  assert.notEqual(hiddenStart, -1, 'descrição visualmente oculta ausente');
  const visible = caption.slice(0, hiddenStart);
  const hidden = caption.slice(hiddenStart);
  for (const text of [visible, hidden]) {
    assert.match(text, /Radix router/);
    assert.match(text, /\/users\/:id/);
  }
});

test('framework: rótulos do diagrama compensam o viewBox para ficarem legíveis', () => {
  const html = readDistHtml('framework/index.html');
  const svg = html.match(/<svg[^>]*class="router-diagram"[^>]*>/)?.[0] ?? '';
  assert.match(svg, /viewBox="0 0 660 380"/);
  const css = readDistCss();
  assert.match(ruleBody(css, '.router-diagram__route-text') ?? '', /font-size:26px/);
});

test('framework: mascote como nó de entrada e copy antes do diagrama em telas compactas', () => {
  const css = readDistCss();
  // O hero vira uma coluna já em 64rem: abaixo disso o diagrama ao lado do texto fica com rótulos ilegíveis.
  const compact = mediaBlocks(css, 'max-width:\\s*64rem');
  assert.ok(compact, 'media query de 64rem ausente');
  assert.match(compact, /\.landing-hero-grid\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)/);
  assert.doesNotMatch(compact, /\.hero__art\s*\{[^}]*order:\s*-1/, 'diagrama não pode vir antes do copy no mobile');
  const trace = ruleBody(css, '.router-diagram__trace') ?? '';
  assert.match(trace, /stroke-dasharray/);
  assert.match(trace, /animation:/);
  assert.doesNotMatch(trace, /infinite/, 'traço do hero deve rodar uma vez, não em loop');
  const reduced = mediaBlocks(css, 'prefers-reduced-motion\\s*:\\s*reduce');
  assert.match(reduced, /\.router-diagram__trace\{[^}]*animation:none/);
  assert.match(reduced, /\.router-diagram__trace\{[^}]*stroke-dashoffset:0/);
});

test('framework: instalação copiável sem chrome falso de terminal', () => {
  const html = readDistHtml('framework/index.html');
  const install = html.match(/<div class="code-block landing-install">[\s\S]*?<\/pre>/)?.[0] ?? '';
  assert.ok(install, 'bloco de instalação ausente');
  assert.match(install, /<pre><code>pnpm add @tupik\/core @tupik\/node<\/code><\/pre>/);
  assert.match(install, /<button[^>]+data-copy[^>]+aria-label="Copy terminal code"[^>]*data-aria-pt="Copiar código terminal"/, 'botão de copiar sem rótulo bilíngue');
  assert.match(install, /<span lang="en">Copy<\/span><span lang="pt-BR">Copiar<\/span>/);
  assert.match(html, /navigator\.clipboard/, 'script de cópia ausente');
  for (const fake of ['$ tupik --features', '$ tupik runtimes', '$ tupik --version', '~/my-api', 'terminal__dots', 'terminal__bar']) {
    assert.ok(!html.includes(fake), 'chrome falso de terminal: ' + fake);
  }
  assert.match(html, new RegExp(`Version ${VERSION_RE} is on npm`));
  assert.match(html, /npm install @tupik\/core @tupik\/node/);
});

/** Fatos medidos da home, na ordem (docs/PROGRESS.md, Fases 1, 2, 4, 6 e 7). */
const measuredFacts = [
  { value: '1,332', command: 'pnpm test' },
  { value: '18.3 kB', command: 'pnpm size:core' },
  { value: '~85 ns', command: 'pnpm bench:ci' },
  { value: '9.0k → 12.0k', command: 'Phase 7 before/after run' },
  { value: '≈ 68k', command: 'serve({ workers: 4, reusePort })' },
  { value: '12.9 kB', command: 'packages/password/wasm/argon2.wasm' },
  { value: '0', command: 'pnpm --filter @tupik/core list --depth 0' },
];

test('framework: os sete fatos medidos têm valor, condição datada e comando', () => {
  const html = readDistHtml('framework/index.html');
  const strip = html.match(/<section[^>]*id="benchmarks"[\s\S]*?<\/section>/)?.[0] ?? '';
  assert.ok(strip, 'seção #benchmarks ausente');
  assert.match(strip, /class="landing-facts-grid"/);
  assert.doesNotMatch(strip, /section--data/);
  const cells = strip.match(/<li class="metric" data-measured="true">[\s\S]*?<\/li>/g) ?? [];
  assert.equal(cells.length, measuredFacts.length, 'esperado um fato medido por item de measuredFacts');
  const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  for (const [index, fact] of measuredFacts.entries()) {
    const cell = cells[index];
    assert.match(cell, new RegExp('<strong class="text-gradient"><span lang="en">' + escape(fact.value) + '</span>'), 'valor ' + fact.value + ' ausente');
    assert.match(cell, /Node 24\.21\.0/, 'condição Node 24 ausente em ' + fact.value);
    assert.ok(cell.includes(escapeHtml(fact.command)), 'comando ' + fact.command + ' ausente em ' + fact.value);
    assert.match(cell, /2026-12-01/, 'data ausente em ' + fact.value);
  }
  for (const cell of cells) {
    assert.doesNotMatch(cell, /85k|≤18|&lt;150/, 'meta misturada com fatos medidos');
  }
  assert.doesNotMatch(strip, /min\+?gzip|minified/i, 'o rótulo medido não pode afirmar minificação');
  assert.match(strip, /href="\/docs\/performance\/"/, 'link para o guia de desempenho ausente');
});

test('framework: não publica metas antes da hora, só fatos medidos', () => {
  const html = readDistHtml('framework/index.html');
  const strip = html.match(/<section[^>]*id="benchmarks"[\s\S]*?<\/section>/)?.[0] ?? '';
  assert.doesNotMatch(strip, /data-target="true"/, 'faixa de metas ainda presente');
  assert.doesNotMatch(strip, /metrics__targets|metric-target/, 'markup de metas ainda presente');
  for (const value of ['≤18 kB', '&lt;150 ns', '85k req/s', 'Targets — not results', 'Metas — não resultados']) {
    assert.ok(!strip.includes(value), 'meta ainda publicada na home: ' + value);
  }
});

test('framework: narrativa de segurança em cartões de benefício, sem cards numerados', () => {
  const html = readDistHtml('framework/index.html');
  assert.doesNotMatch(html, /feature-card/, 'grade antiga de oito cards ainda presente');
  const section = html.match(/<section[^>]*id="security"[\s\S]*?<\/section>/)?.[0] ?? '';
  assert.ok(section, 'seção #security ausente');
  const items = section.match(/data-benefit="[a-z-]+"/g) ?? [];
  assert.equal(items.length, 4, 'esperado quatro pilares de segurança');
  for (const heading of ['Access is mandatory', 'Data has a class', 'CI checks what review misses', 'LGPD and GDPR from the code']) {
    assert.ok(section.includes(heading), 'pilar "' + heading + '" ausente');
  }
  for (const href of ['/docs/security/', '/docs/audit/', '/docs/security-testing/', '/docs/lint/', '/docs/data-map/']) {
    assert.ok(section.includes(`href="${href}"`), `link ${href} ausente da seção de segurança`);
  }
  assert.doesNotMatch(section, /landing-step-index/, 'pilares não devem ter numeração');
});

test('framework: contrato com quatro checagens na ordem do motor', () => {
  const html = readDistHtml('framework/index.html');
  const contract = html.match(/<section[^>]*id="contract"[\s\S]*?<\/section>/)?.[0] ?? '';
  assert.ok(contract, 'seção #contract ausente');
  assert.doesNotMatch(contract, /section--data/);
  const stages = [...contract.matchAll(/data-stage="([a-z]+)"/g)].map((match) => match[1]);
  assert.deepEqual(stages, ['schema', 'access', 'handler', 'response']);
  assert.match(contract, /<ol class="landing-steps"/);
  assert.equal((contract.match(/<h3/g) ?? []).length, 4, 'cada estágio precisa de um título');
  for (const [en, pt] of [['Validate', 'Validar'], ['Authorize', 'Autorizar'], ['Handle', 'Tratar'], ['Shape', 'Cortar']]) {
    assert.ok(contract.includes('<span lang="en">' + en + '</span><span lang="pt-BR">' + pt + '</span>'), 'estágio ' + en + ' sem par EN/PT');
  }
});

/** Os 17 pacotes de tupik-monorepo/packages, na ordem dos cartões da home do framework. */
const homePackages = [
  '@tupik/core', '@tupik/schema', '@tupik/node', '@tupik/edge', '@tupik/bun', '@tupik/uws', '@tupik/hono', '@tupik/client',
  '@tupik/openapi', '@tupik/middleware', '@tupik/infra', '@tupik/env', '@tupik/password', '@tupik/lint',
  '@tupik/mcp', '@tupik/testing', 'create-tupik',
];

/** Seção #packages da home do framework (cartões dos pacotes). */
function packagesSection() {
  const html = readDistHtml('framework/index.html');
  const section = html.match(/<section[^>]*id="packages"[\s\S]*?<\/section>/)?.[0] ?? '';
  return section;
}

test('framework: cartões com os 17 pacotes publicados no npm', () => {
  const section = packagesSection();
  assert.ok(section, 'seção #packages ausente');
  const names = [...section.matchAll(/<a class="card-link[^"]*" href="\/docs\/api\/#[^"]+">([^<]+)<\/a>/g)].map((match) => match[1]);
  assert.deepEqual(names, homePackages);
  const dirs = frameworkPackageDirs();
  assert.equal(homePackages.length, dirs.length, 'o framework deve listar todos os pacotes de packages/');
  const html = readDistHtml('framework/index.html');
  assert.match(html, new RegExp(`published on npm as ${VERSION_RE}`));
  assert.doesNotMatch(html, /not published on npm yet|pre-release|coming soon/i, 'texto de pré-lançamento no framework');
  assert.doesNotMatch(html, /create-tupik[\s\S]{0,120}pending/i, 'create-tupik ainda descrito como pendente');
});

test('framework: cada pacote leva à sua seção na referência da API', () => {
  const section = packagesSection();
  for (const name of homePackages) {
    const anchor = name.replace('@tupik/', '');
    assert.ok(section.includes(`href="/docs/api/#${anchor}"`), `${name} sem link para #${anchor}`);
  }
});

/** Páginas da integração @tupik/hono (montagem e guia de migração Hono → Tupik). */
const honoIntegrationPaths = new Set(['docs/hono/index.html', 'docs/examples/index.html', 'docs/api/index.html']);

/** Juízo sobre o Hono (melhor, pior, mais maduro, sem tal recurso), proibido fora da integração. */
const honoVerdict =
  /\bHono\b[^.]{0,80}\b(?:better|worse|mature|ecosystem|lacks|melhor|pior|maduro|ecossistema|não tem)\b|\b(?:better|worse|melhor|pior)\b[^.]{0,40}\bHono\b/i;

test('nenhuma página compara o Tupik com outros frameworks', () => {
  const others = /\b(?:Elysia|Fastify|Express|Koa|Encore|NestJS)\b/;
  const comparative = [
    /\b(?:faster|slower|quicker)\s+than\b/i,
    /mais\s+(?:rápido|lento)\s+que/i,
    /\bvs\.?\s+(?:Hono|raw|<code>node:http|<code>Bun\.serve)/i,
    /\b(?:parity|paridade|ratio|razão)\b/i,
    /\b(?:ties|empata)\b/i,
    /Hono\s+(?:does not|doesn't|não faz|can't|cannot)/i,
  ];
  for (const path of allHtmlPaths) {
    const html = readDistHtml(path);
    const text = [textInLang(html, 'en'), textInLang(html, 'pt-BR')].join('\n');
    assert.doesNotMatch(text, others, `outro framework citado em ${path}`);
    for (const pattern of comparative) {
      assert.doesNotMatch(text, pattern, `frase comparativa ${pattern} em ${path}`);
    }
    if (!honoIntegrationPaths.has(path)) {
      // Fora da integração, o Hono só aparece como alvo de montagem ou detalhe técnico, nunca avaliado.
      assert.doesNotMatch(text, honoVerdict, `Hono avaliado em ${path}`);
    }
  }
  assert.doesNotMatch(readDistHtml('index.html'), /id="compare"|data-framework=/, 'tabela de comparação ainda na home');
});

test('framework: âncoras e runtimes verificados, sem status não testado', () => {
  const html = readDistHtml('framework/index.html');
  for (const id of ['benchmarks', 'security', 'contract', 'showcase', 'runtimes', 'packages', 'examples']) {
    assert.match(html, new RegExp('<section[^>]+id="' + id + '"'), 'seção #' + id + ' ausente');
  }
  const runtimes = html.match(/<section[^>]*id="runtimes"[\s\S]*?<\/section>/)?.[0] ?? '';
  assert.equal((runtimes.match(/<article class="card/g) ?? []).length, 6, 'esperado seis runtimes');
  assert.equal((runtimes.match(/Verified on /g) ?? []).length, 6, 'cada runtime precisa estar verificado');
  assert.doesNotMatch(runtimes, /untested|não testado|not tested/i);
  assert.match(runtimes, /Deno 2\.9\.6/);
  assert.match(runtimes, /Fastly/);
  assert.match(runtimes, /Viceroy 0\.23\.0/);
  assert.match(runtimes, /Node\.js 22\/24/);
});

const exampleNames = ['minimal', 'saas-workers-d1', 'webhooks', 'realtime', 'hono-mount', 'mcp-server'];
const exampleUrl = (name) => `https://github.com/CodeHamper/tupikjs/tree/main/examples/${name}`;

test('framework: seção de exemplos lista os seis apps e o repositório com o código', () => {
  const html = readDistHtml('framework/index.html');
  const section = html.match(/<section[^>]*id="examples"[\s\S]*?<\/section>/)?.[0] ?? '';
  assert.ok(section, 'seção #examples ausente');
  for (const name of exampleNames) {
    assert.ok(section.includes(`href="${exampleUrl(name)}"`), `link da pasta de ${name} ausente do framework`);
    assert.ok(section.includes(`>${name}<span`), `exemplo ${name} sem nome no cartão`);
  }
  assert.match(section, /href="\/docs\/examples\/"/);
  assert.match(section, /href="https:\/\/github\.com\/CodeHamper\/tupikjs"/);
  assert.match(section, /Source code on GitHub/);
});

test('exemplos: cada app linka a própria pasta no GitHub', () => {
  const html = readDistHtml('docs/examples/index.html');
  for (const name of exampleNames) {
    const link = new RegExp(`<a href="${exampleUrl(name)}"[^>]*><code>examples/${name}</code>`);
    assert.match(html, link, `link da pasta de ${name} ausente em /docs/examples/`);
  }
});

/** Todas as tags <a> com href do corpo de uma página. */
function anchors(html) {
  return [...bodyMarkup(html).matchAll(/<a\b[^>]*\shref="([^"]*)"[^>]*>/g)].map((match) => ({ tag: match[0], href: match[1] }));
}

test('links externos abrem em nova aba com rel noopener e aviso nos dois idiomas', () => {
  let external = 0;
  for (const path of allHtmlPaths) {
    const html = readDistHtml(path);
    for (const { tag, href } of anchors(html)) {
      if (!/^https?:\/\//.test(href) || href.startsWith('https://tupik.org')) continue;
      external += 1;
      assert.match(tag, /\starget="_blank"/, `link externo sem target em ${path}: ${tag}`);
      assert.match(tag, /\srel="[^"]*\bnoopener\b[^"]*"/, `link externo sem noopener em ${path}: ${tag}`);
      assert.match(tag, /\srel="[^"]*\bnoreferrer\b[^"]*"/, `link externo sem noreferrer em ${path}: ${tag}`);
    }
    const marked = html.match(/target="_blank"/g)?.length ?? 0;
    const notes = html.match(/<span class="visually-hidden"><span lang="en"> \(opens in a new tab\)<\/span><span lang="pt-BR"> \(abre em nova aba\)<\/span><\/span><\/a>/g)?.length ?? 0;
    assert.equal(notes, marked, `aviso de nova aba ausente em algum link de ${path}`);
  }
  assert.ok(external > allHtmlPaths.length, `poucos links externos conferidos: ${external}`);
});

test('links internos e âncoras abrem na mesma aba', () => {
  let internal = 0;
  for (const path of allHtmlPaths) {
    for (const { tag, href } of anchors(readDistHtml(path))) {
      if (/^https?:\/\//.test(href) && !href.startsWith('https://tupik.org')) continue;
      internal += 1;
      assert.doesNotMatch(tag, /\starget=/, `link interno com target em ${path}: ${tag}`);
    }
  }
  assert.ok(internal > allHtmlPaths.length * 10, `poucos links internos conferidos: ${internal}`);
});

test('framework: showcase de código com access, classify e defineErrors realçado e comentários bilíngues', () => {
  const html = readDistHtml('framework/index.html');
  const showcase = html.match(/<section[^>]*id="showcase"[\s\S]*?<\/section>/)?.[0] ?? '';
  assert.match(showcase, /<pre lang="en"[^>]*>[\s\S]*createApp[\s\S]*createModule[\s\S]*?<\/pre>/);
  assert.match(showcase, /<pre lang="pt-BR"[^>]*>[\s\S]*createApp[\s\S]*?<\/pre>/);
  for (const name of ['access', 'owner', 'classify', 'defineErrors', 'ctx.fail', 'authenticate']) {
    assert.ok(showcase.includes(name), `${name} ausente do exemplo da home`);
  }
  assert.match(showcase, /class="tok-keyword">import</);
  assert.match(showcase, /only the owner reads it; anyone else gets 404/);
  assert.match(showcase, /só o dono lê; qualquer outro recebe 404/);
});

test('framework: sem chrome falso e sem claims obsoletos', () => {
  const html = readDistHtml('framework/index.html');
  for (const stale of ['Thunder-fast', '85–110%', '12.3k', 'tupik --features', 'tupik runtimes', '~/my-api']) {
    assert.ok(!html.includes(stale), 'claim ou chrome obsoleto na home: ' + stale);
  }
  assert.doesNotMatch(html, /\$ (?:cat|ls|tupik|pnpm) /, 'kicker com comando falso');
});

test('benchmarks: claims obsoletos só podem existir dentro de uma meta rotulada', () => {
  const stale = [
    ['85–110% de Hono', /85[–-]110\s*%/],
    ['28.3k req/s', /28[.,]3\s*k/i],
    ['12.3k req/s', /12[.,]3\s*k/i],
    ['85k req/s como resultado', /85\s*k\s*req\/s/i],
    ['10,030 req/s antigo', /10[.,]030/],
  ];
  for (const path of ['framework/index.html', 'docs/router/index.html', 'docs/node/index.html', 'docs/performance/index.html']) {
    const html = readDistHtml(path);
    const visible = withoutTargets(bodyMarkup(html));
    for (const [label, pattern] of stale) {
      assert.doesNotMatch(visible, pattern, label + ' fora de uma meta em ' + path);
    }
  }
});

test('benchmarks: o guia Node traz medições de throughput do Tupik com condição', () => {
  const html = readDistHtml('docs/node/index.html');
  const rows = html.match(/<tr data-measured="true">[\s\S]*?<\/tr>/g) ?? [];
  assert.equal(rows.length, 3, 'esperado três linhas medidas no guia Node, encontradas ' + rows.length);
  const all = rows.join('\n');
  for (const value of ['26.9k to 29.4k', '9.0k to 12.0k', '68k']) {
    assert.ok(all.includes(value), 'valor medido ' + value + ' ausente');
  }
  for (const row of rows) {
    assert.match(row, /Node 24\.21\.0/, 'runtime ausente na linha medida: ' + row);
    assert.match(row, /2026-12-01/, 'data ausente na linha medida: ' + row);
    assert.match(row, /pnpm bench(?::parity|:body)?|autocannon/, 'comando ausente na linha medida: ' + row);
  }
  assert.doesNotMatch(html, /data-target="true"/, 'mínimos de razão contra outro servidor não são mais publicados');
  assert.match(html, /href="\/docs\/performance\/"/);
});

test('benchmarks: o guia Router mede matchInto e match com condição e separa a meta', () => {
  const html = readDistHtml('docs/router/index.html');
  const rows = html.match(/<tr data-measured="true">[\s\S]*?<\/tr>/g) ?? [];
  assert.equal(rows.length, 3, 'esperado três linhas medidas no guia Router, encontradas ' + rows.length);
  const all = rows.join('\n');
  for (const value of ['54.6 to 82.4 ns', '85.0 ns', '175.6 ns']) {
    assert.ok(all.includes(value), 'valor medido ' + value + ' ausente');
  }
  for (const row of rows) {
    assert.match(row, /Node 24\.21\.0/, 'runtime ausente na linha medida: ' + row);
    assert.match(row, /2026-12-01/, 'data ausente na linha medida: ' + row);
    assert.match(row, /pnpm bench(?::ci)?/, 'comando ausente na linha medida: ' + row);
  }
  assert.match(textInLang(html, 'en'), /above the 150 ns target/);
  assert.match(textInLang(html, 'pt-BR'), /acima da meta de 150 ns/);
  const targets = html.match(/<[^>]+data-target="true"[^>]*>[\s\S]*?<\/[a-z]+>/g) ?? [];
  assert.ok(targets.some((target) => target.includes('150 ns')), 'meta de 150 ns ausente');
  assert.ok(targets.some((target) => target.includes('200 ns')), 'limite do gate de 200 ns ausente');
});

test('nenhum bloco de código ou terminal exibe chrome falso de janela', () => {
  for (const path of allHtmlPaths) {
    const html = readDistHtml(path);
    assert.doesNotMatch(html, /code-block__dots|terminal__dots|terminal__bar|terminal__prompt/, 'chrome falso em ' + path);
  }
  const css = readDistCss();
  assert.doesNotMatch(css, /code-block__dots|terminal__dots|terminal__bar|terminal__prompt/);
});

test('nenhum seletor morto de Task 2 permanece no CSS', () => {
  const css = readDistCss();
  for (const selector of ['.mascot--lg', '.section-head__kicker', '.feature-card']) {
    assert.ok(!css.includes(selector), 'seletor morto emitido: ' + selector);
  }
});

test('framework: o texto em inglês não contém frases em português (e vice-versa)', () => {
  const html = readDistHtml('framework/index.html');
  const en = textInLang(html, 'en');
  const pt = textInLang(html, 'pt-BR');
  for (const word of ['Começar', 'Medido', 'Pacotes', 'roteador', 'segurança']) {
    assert.ok(!en.includes(word), '"' + word + '" no texto em inglês');
    assert.ok(pt.includes(word), '"' + word + '" ausente do texto em português');
  }
  for (const word of ['Get started', 'Measured', 'Packages', 'router', 'Security']) {
    assert.ok(en.includes(word), '"' + word + '" ausente do texto em inglês');
    assert.ok(!pt.includes(word), '"' + word + '" no texto em português');
  }
});

// ---------------------------------------------------------------------------
// Docs: índice, shell e guias
// ---------------------------------------------------------------------------

test('docs: o índice lista as entradas de topo e todos os filhos de middleware', () => {
  const html = readDistHtml('docs/index.html');
  assert.match(html, /<h1[^>]*><span lang="en">Documentation<\/span><span lang="pt-BR">Documentação<\/span><\/h1>/);
  const items = html.match(/<li class="docs-index__item"/g) ?? [];
  assert.equal(items.length, docEntryCount);
  for (const [index, slug] of slugs.entries()) {
    assert.ok(html.includes(`href="/docs/${slug}/"`), `link /docs/${slug}/ ausente`);
    assert.ok(html.includes(`<span lang="en">${docTitlesEn[index]}</span><span lang="pt-BR">${docTitlesPt[index]}</span>`), `título ${slug} ausente`);
  }
  for (const [index, slug] of middlewareSlugs.entries()) {
    assert.ok(html.includes(`href="/docs/middleware/${slug}/"`), `link middleware/${slug} ausente do índice`);
    assert.ok(
      html.includes(`<span lang="en">${middlewareTitlesEn[index]}</span><span lang="pt-BR">${middlewareTitlesPt[index]}</span>`),
      `título middleware/${slug} ausente`,
    );
  }
});

test('docs: cada guia linka de volta ao índice e traz sidebar com todas as entradas', () => {
  for (const slug of allDocSlugs) {
    const html = readDistHtml(`docs/${slug}/index.html`);
    assert.match(html, /<a[^>]+href="\/docs\/"/, `link para /docs/ ausente em ${slug}`);
    const sidebar = html.match(/<nav[^>]*class="docs-sidebar"[\s\S]*?<\/nav>/)?.[0] ?? '';
    assert.equal(sidebar.match(/<li>/g)?.length, docEntryCount, `sidebar incompleta em ${slug}`);
    assert.match(sidebar, new RegExp(`href="/docs/${slug}/"[^>]*aria-current="page"`), `item atual sem aria-current em ${slug}`);
  }
});

test('docs: breadcrumb e prev/next bilíngues seguem a ordem da sidebar', () => {
  const html = readDistHtml('docs/router/index.html');
  assert.match(html, /<nav[^>]*aria-label="Breadcrumb"/);
  const breadcrumbStart = html.indexOf('<nav class="docs-breadcrumb"');
  const breadcrumb = html.slice(breadcrumbStart, html.indexOf('</nav>', breadcrumbStart));
  assert.ok(breadcrumb.includes('href="/docs/#guides"'), 'link de seção do breadcrumb ausente');
  assert.ok(breadcrumb.includes('<span lang="en">Guides</span><span lang="pt-BR">Guias</span>'), 'link de seção do breadcrumb sem par EN/PT');
  assert.match(html, /rel="prev" href="\/docs\/password\/"[\s\S]*?lang="en">Previous<\/span><span lang="pt-BR">Anterior</);
  assert.match(html, /rel="next" href="\/docs\/schema\/"[\s\S]*?lang="en">Next<\/span><span lang="pt-BR">Próximo</);
  for (const [index, slug] of orderedDocSlugs.entries()) {
    const page = readDistHtml(`docs/${slug}/index.html`);
    const previous = orderedDocSlugs[index - 1];
    const next = orderedDocSlugs[index + 1];
    if (previous === undefined) assert.doesNotMatch(page, /rel="prev"/, `prev inesperado em ${slug}`);
    else assert.ok(page.includes(`rel="prev" href="/docs/${previous}/"`), `prev de ${slug} deveria ser ${previous}`);
    if (next === undefined) assert.doesNotMatch(page, /rel="next"/, `next inesperado em ${slug}`);
    else assert.ok(page.includes(`rel="next" href="/docs/${next}/"`), `next de ${slug} deveria ser ${next}`);
  }
});

test('docs: a sidebar agrupa as seis seções editoriais na ordem definida', () => {
  for (const slug of allDocSlugs) {
    const sidebar = readDistHtml(`docs/${slug}/index.html`).match(/<nav[^>]*class="docs-sidebar"[\s\S]*?<\/nav>/)?.[0] ?? '';
    assert.ok(sidebar, `sidebar ausente em ${slug}`);
    assert.deepEqual(
      [...sidebar.matchAll(/data-docs-section="([a-z]+)"/g)].map((match) => match[1]),
      docSections.map(([id]) => id),
      `ordem das seções em ${slug}`,
    );
    for (const [, en, pt] of docSections) {
      assert.ok(sidebar.includes(`<span lang="en">${en}</span><span lang="pt-BR">${pt}</span>`), `título de seção ${en} ausente em ${slug}`);
    }
    const links = [...sidebar.matchAll(/href="\/docs\/([^"]+)\/"/g)].map((match) => match[1]);
    assert.deepEqual(links, orderedDocSlugs, `ordem dos links da sidebar em ${slug}`);
  }
});

test('docs: a sidebar única lista todos os guias e o índice uma vez (Task 5)', () => {
  for (const slug of allDocSlugs) {
    const html = readDistHtml(`docs/${slug}/index.html`);
    const sidebars = html
      .split('<nav class="docs-sidebar"')
      .slice(1)
      .map((part) => part.split('</nav>')[0]);
    assert.equal(sidebars.length, 1, `esperada uma sidebar em ${slug}, encontradas ${sidebars.length}`);
    const hrefs = [...sidebars[0].matchAll(/href="([^"]+)"/g)].map((match) => match[1]);
    assert.equal(hrefs.length, docEntryCount + 1, `sidebar com todos os guias + índice em ${slug}`);
    assert.deepEqual(hrefs, [...orderedDocSlugs.map((entry) => `/docs/${entry}/`), '/docs/'], `links da sidebar única em ${slug}`);
  }
});

test('docs: o grupo ativo recebe is-current e só o link atual usa aria-current', () => {
  for (const slug of allDocSlugs) {
    const sidebar = readDistHtml(`docs/${slug}/index.html`).match(/<nav[^>]*class="docs-sidebar"[\s\S]*?<\/nav>/)?.[0] ?? '';
    const groups = [...sidebar.matchAll(/<details[^>]*data-docs-section="([a-z]+)"[^>]*>/g)];
    assert.equal(groups.length, docSections.length, `seis grupos em ${slug}`);
    const current = groups.filter((match) => match[0].includes('is-current'));
    assert.equal(current.length, 1, `um único grupo is-current em ${slug}`);
    assert.equal(current[0][1], sectionOf(slug), `grupo ativo de ${slug}`);
    assert.equal((sidebar.match(/aria-current="page"/g) ?? []).length, 1, `um aria-current por sidebar em ${slug}`);
    assert.match(sidebar, new RegExp(`href="/docs/${slug}/"[^>]*aria-current="page"`), `item atual sem aria-current em ${slug}`);
  }
});

test('docs: a sidebar não usa números decorativos', () => {
  for (const slug of allDocSlugs) {
    const sidebar = readDistHtml(`docs/${slug}/index.html`).match(/<nav[^>]*class="docs-sidebar"[\s\S]*?<\/nav>/)?.[0] ?? '';
    assert.doesNotMatch(sidebar, /docs-sidebar__n|aria-hidden="true">\d{2}</, `número decorativo em ${slug}`);
    for (const link of sidebar.matchAll(/<a[^>]*>([\s\S]*?)<\/a>/g)) {
      const text = link[1].replace(/<[^>]+>/g, '').trim();
      assert.doesNotMatch(text, /^\d{2}\b/, `link numerado em ${slug}: ${text}`);
    }
  }
});

test('docs: o índice agrupa em três colunas editoriais sem contagem obsoleta', () => {
  const html = readDistHtml('docs/index.html');
  assert.doesNotMatch(html, /Eight short guides|Oito guias curtos/);
  assert.doesNotMatch(html, /docs-index__order/);
  assert.deepEqual(
    [...html.matchAll(/data-docs-section="([a-z]+)"/g)].map((match) => match[1]),
    docSections.map(([id]) => id),
    'ordem das seções no índice',
  );
  assert.equal((html.match(/<li class="docs-index__item"/g) ?? []).length, docEntryCount);
  const columns = ruleBody(readDistCss(), '.docs-index__columns') ?? '';
  assert.match(columns, /display:grid/);
  assert.match(columns, /grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
});

test('docs: cada guia publica sumário "Nesta página" com script de scrollspy', () => {
  for (const slug of allDocSlugs) {
    const html = readDistHtml(`docs/${slug}/index.html`);
    const nav = html.match(/<nav[^>]*data-docs-toc[^>]*>/)?.[0] ?? '';
    assert.match(nav, /class="docs-toc"/, `nav do sumário ausente em ${slug}`);
    assert.match(nav, /\shidden(?:\s|>)/, `sumário deve nascer oculto em ${slug}`);
    assert.match(html, /<script[^>]*data-docs-toc-script[^>]*>/, `script do sumário ausente em ${slug}`);
    assert.ok(
      html.includes('<span lang="en">On this page</span><span lang="pt-BR">Nesta página</span>'),
      `título bilíngue do sumário ausente em ${slug}`,
    );
    const script = html.match(/<script[^>]*data-docs-toc-script[^>]*>([\s\S]*?)<\/script>/)?.[1] ?? '';
    assert.match(script, /querySelectorAll\(['"]h2, h3['"]\)/, `seleção de h2/h3 ausente em ${slug}`);
    assert.match(script, /addEventListener\(\s*['"]scroll['"]/, `scrollspy ausente em ${slug}`);
    assert.match(script, /aria-current/, `estado ativo do sumário ausente em ${slug}`);
  }
});

test('docs: sumário é sticky no desktop e some abaixo de 64rem sem JS', () => {
  const css = readDistCss();
  const toc = ruleBody(css, '.docs-toc') ?? '';
  assert.match(toc, /position:sticky/);
  assert.match(toc, /top:calc\(var\(--header-h\) \+ 1\.25rem\)/);
  assert.match(ruleBody(css, '.docs-toc[hidden]') ?? '', /display:none/);
  const below = mediaBlocks(css, 'max-width:\\s*64rem');
  assert.match(below, /\.docs-toc\{[^}]*display:none/, 'sumário deve sumir abaixo de 64rem');
});

test('docs: layout de leitura usa 15,5rem de sidebar, 13,5rem de sumário e medida de 62–72ch', () => {
  const css = readDistCss();
  const shell = ruleBody(css, '.docs-shell') ?? '';
  const desktop = mediaBlocks(css, 'min-width:\\s*64rem');
  assert.match(shell + '\n' + desktop, /grid-template-columns:15\.5rem minmax\(0,1fr\) 13\.5rem/);
  const measure = Number((readTokensCss().match(/--tk-measure:\s*(\d+)ch/) ?? [])[1]);
  assert.ok(measure >= 62 && measure <= 72, `medida (--tk-measure) fora de 62–72ch: ${measure}`);
  assert.match(ruleBody(css, '.callout') ?? '', /max-width:var\(--tk-measure\)/);
});

test('docs: o pager não tem span vazio e empilha sem vão no mobile', () => {
  const pager = readDistHtml('docs/quickstart/index.html').match(/<nav[^>]*class="docs-pager"[\s\S]*?<\/nav>/)?.[0] ?? '';
  assert.ok(pager, 'pager ausente');
  assert.doesNotMatch(pager, /<span\s*\/>|<span><\/span>/);
  const mobile = mediaBlocks(readDistCss(), 'max-width:\\s*56rem');
  assert.match(mobile, /\.docs-pager\{[^}]*flex-direction:column/);
  assert.match(mobile, /\.docs-pager\{[^}]*gap:0/);
});

test('docs: a sidebar única vem antes do breadcrumb; grupos colapsam sem drawer (Task 5)', () => {
  const html = readDistHtml('docs/router/index.html');
  assert.doesNotMatch(html, /docs-drawer/, 'drawer mobile duplicado deve sair do markup');
  assert.doesNotMatch(html, /data-docs-sidebar="(?:desktop|mobile)"/, 'cópias desktop/mobile devem sair do markup');
  const sidebar = html.match(/<nav[^>]*class="docs-sidebar"[^>]*>/)?.[0] ?? '';
  assert.ok(sidebar, 'nav.docs-sidebar ausente');
  assert.ok(html.indexOf(sidebar) < html.indexOf('<nav class="docs-breadcrumb"'), 'sidebar deve vir antes do breadcrumb');
  const css = readDistCss();
  const mobile = mediaBlocks(css, 'max-width:\\s*56rem');
  assert.doesNotMatch(mobile, /docs-drawer/, 'regra de drawer restante no CSS mobile');
  assert.match(mobile, /\.docs-sidebar\{[^}]*position:static/);
  assert.match(ruleBody(css, '.docs-nav__summary') ?? '', /display:flex/);
  const desktop = mediaBlocks(css, 'min-width:\\s*56\\.0625rem');
  assert.doesNotMatch(desktop, /docs-drawer/, 'drawer deve sumir do CSS desktop');
  assert.match(desktop, /\.docs-sidebar\{[^}]*position:sticky/, 'sidebar única deve grudar no desktop');
});

test('docs: o footer lista só as dez entradas escolhidas, sem filhos de middleware nem receitas', () => {
  const footer = readDistHtml('docs/index.html').match(/<footer[^>]*class="site-footer"[\s\S]*?<\/footer>/)?.[0] ?? '';
  const nav = footer.match(/<nav[^>]*aria-label="Guides"[\s\S]*?<\/nav>/)?.[0] ?? '';
  const hrefs = [...nav.matchAll(/href="\/docs\/([^"]+)\/"/g)].map((match) => match[1]);
  assert.deepEqual(hrefs, footerSlugs);
  assert.ok(!hrefs.some((href) => href.startsWith('middleware/') || href.startsWith('recipes/')), 'footer não pode listar filhos');
});

test('footer: encerra a rota com marca, CTA e duas colunas de guias', () => {
  const html = readDistHtml('docs/index.html');
  const footer = html.match(/<footer[^>]*class="site-footer"[\s\S]*?<\/footer>/)?.[0] ?? '';
  assert.ok(footer, 'footer ausente');

  const route = footer.match(/<div[^>]*class="site-footer__route"[^>]*>([\s\S]*?)<\/div>/)?.[1] ?? '';
  const routeSvg = route.match(/<svg[^>]*>/)?.[0] ?? '';
  assert.match(routeSvg, /aria-hidden="true"/, 'SVG da rota sem aria-hidden');
  assert.match(routeSvg, /focusable="false"/, 'SVG da rota sem focusable');
  assert.match(route, /<path d="M0 78h708c24 0 38-9 52-28 13-18 28-28 50-28h390"/, 'traçado da rota ausente');
  assert.match(route, /class="site-footer__node"/, 'nó final da rota ausente');

  const mark = footer.match(/<a[^>]*class="site-footer__mark"[^>]*>/)?.[0] ?? '';
  assert.match(mark, /href="\/"/, 'marca do footer deve voltar à home');
  assert.match(mark, /aria-label="Tupik home"/, 'marca do footer sem rótulo acessível');
  assert.match(mark, /data-aria-en="Tupik home"/, 'rótulo EN da marca ausente');
  assert.match(mark, /data-aria-pt="Tupik, página inicial"/, 'rótulo PT da marca ausente');
  assert.match(footer, /class="site-footer__underscore"[^>]*>_</, 'underscore da marca ausente');
  assert.equal((footer.match(/<nav\b/g) ?? []).length, 1, 'footer deve ter um único nav');
  assert.match(footer, /class="site-footer__all" href="\/docs\/"/, 'link All guides ausente');

  assert.match(footer, /class="site-footer__cta" href="\/docs\/quickstart\/"/, 'CTA de quickstart ausente');
  assert.match(footer, /class="site-footer__quiet" href="\/docs\/"/, 'link discreto para os guias ausente');
  assert.match(footer, /lang="en">End of the route<\/span><span lang="pt-BR">Fim da rota/, 'eyebrow bilíngue ausente');

  const columns = footer.match(/class="site-footer__guide-columns"[\s\S]*?<\/div>/)?.[0] ?? '';
  const lists = columns.match(/<ul>[\s\S]*?<\/ul>/g) ?? [];
  assert.equal(lists.length, 2, 'guias devem ocupar duas colunas');
  for (const list of lists) {
    assert.equal((list.match(/<li>/g) ?? []).length, 5, 'cada coluna de guias deve ter cinco links');
  }

  assert.match(footer, /github\.com\/CodeHamper\/tupikjs/, 'link do projeto ausente');
  assert.match(footer, /lang="en">\(source code\)<\/span><span lang="pt-BR">\(código-fonte\)/, 'nota do repositório ausente');
  assert.doesNotMatch(footer, /coming soon|em breve/, 'repositório ainda prometido como vazio');
  assert.match(footer, /class="site-footer__status-dot"[^>]*aria-hidden="true"/, 'indicador de status ausente');
  assert.match(footer, /lang="en">Stable on npm<\/span><span lang="pt-BR">Estável no npm/, 'status bilíngue ausente');
  assert.match(footer, new RegExp(`class="site-footer__version">v${VERSION_RE}<`), 'versão 1.1.0 no footer ausente');
  assert.match(footer, /class="site-footer__version">v\d+\.\d+\.\d+</, 'versão no footer ausente');
  assert.match(footer, /class="site-footer__legal">MIT · tupik\.org</, 'barra legal deve manter MIT sem repetir a versão');
  assert.doesNotMatch(footer, /site-footer__(col|title)\b/, 'classes antigas do footer ainda são emitidas');
});

test('docs: h2 e h3 não exibem prefixos markdown e seguem a escala editorial', () => {
  const css = readDistCss();
  assert.doesNotMatch(css, /content:\s*['"]#{2,3}\s*['"]/);
  assert.match(ruleBody(css, '.docs-guide h2') ?? '', /font-size:1\.45rem/);
  assert.match(ruleBody(css, '.docs-guide h3') ?? '', /font-size:1\.12rem/);
  for (const slug of allDocSlugs) {
    const html = readDistHtml(`docs/${slug}/index.html`);
    const article = html.match(/<article[^>]*class="docs-guide"[\s\S]*?<\/article>/)?.[0] ?? '';
    assert.doesNotMatch(article, /<h[23][^>]*>\s*#{2,3}\s/, `prefixo markdown literal em ${slug}`);
  }
});

test('docs: cada guia tem h1 e lead bilíngues e exemplo em <pre>', () => {
  for (const [index, slug] of slugs.entries()) {
    const html = readDistHtml(`docs/${slug}/index.html`);
    assert.ok(
      html.includes(`<h1><span lang="en">${docTitlesEn[index]}</span><span lang="pt-BR">${docTitlesPt[index]}</span></h1>`),
      `h1 bilíngue ausente em ${slug}`,
    );
    assert.match(html, /class="docs-guide__lead"><span lang="en">[^<]+<\/span><span lang="pt-BR">[^<]+</);
    if (slug !== 'examples') assert.match(html, /<pre[^>]*>[\s\S]*?<\/pre>/, `exemplo em <pre> ausente em ${slug}`);
  }
  for (const [index, slug] of middlewareSlugs.entries()) {
    const html = readDistHtml(`docs/middleware/${slug}/index.html`);
    assert.ok(
      html.includes(`<h1><span lang="en">${middlewareTitlesEn[index]}</span><span lang="pt-BR">${middlewareTitlesPt[index]}</span></h1>`),
      `h1 bilíngue ausente em middleware/${slug}`,
    );
    assert.match(html, /class="docs-guide__lead"><span lang="en">[^<]+<\/span><span lang="pt-BR">[^<]+/);
    assert.match(html, /<pre[^>]*>[\s\S]*?<\/pre>/, `exemplo em <pre> ausente em middleware/${slug}`);
  }
});

const pageExpectations = {
  'docs/quickstart/index.html': {
    shared: ['createApp', 'createModule', 'serve(app', 'app.fetch', 'defineErrors', 'ctx.fail'],
    en: ['Install', 'Create the app', 'Access, owners and errors', 'Test without a server'],
    pt: ['Instalar', 'Criar o app', 'Acesso, dono e erros', 'Testar sem servidor'],
  },
  'docs/router/index.html': {
    shared: ['RadixRouter', 'matchInto', ':id', '*path', 'HEAD fallback', '54.6 to 82.4 ns', '85.0 ns', '175.6 ns', '150 ns'],
    en: ['Usage', 'Parameters', 'static wins', 'Performance'],
    pt: ['Uso', 'Parâmetros', 'estático vence', 'Desempenho'],
  },
  'docs/schema/index.html': {
    shared: ['Standard Schema v1', 'RFC 9457', 'application/problem+json', 'compileSerializer'],
    en: ['Route validation', 'Standalone validation', 'Compiled serializer'],
    pt: ['Validação na rota', 'Validação avulsa', 'Serializer compilado'],
  },
  'docs/node/index.html': {
    shared: ['serve(', '@tupik/node', 'bodyLimit', 'Fast-path', 'dispatch', 'upgradeWebSocket', 'dispatchUpgrade', 'maxPayload', 'idleTimeout', 'closeTimeout', 'permessage-deflate', '1009', '426'],
    en: ['Request path', 'without allocating a native undici', 'run before the 101'],
    pt: ['Caminho da requisição', 'sem alocar um', 'rodam antes do 101'],
  },
  'docs/edge-bun/index.html': {
    shared: ['toEdgeHandler', 'createEdgeWorker', 'createBunHandler', 'serveBun', 'getEnv', 'scheduled', 'retryDelaySeconds', 'onError', 'setReject', 'QueueConsumer', 'QueueFailure', 'ScheduledControllerLike', 'MessageBatchLike', 'MessageLike', 'ForwardableEmailMessageLike', 'EdgeWorkerHandlers', 'Deno.serve', 'Deno 2.9.6', 'ServeHandlerInfo', 'Deno.env', 'smoke:deno', 'fastly:env', 'Viceroy 0.23.0', 'smoke:fastly'],
    en: ['Bindings reach handlers', 'not verified yet', 'or, with full control over Bun.serve', 'Only the handlers you pass are exported', 'never the body'],
    pt: ['Os bindings chegam aos', 'ainda não foram verificados', 'ou, com controle total do Bun.serve', 'Só os handlers passados são exportados', 'nunca o corpo'],
  },
  'docs/client/index.html': {
    shared: ['createClient', 'streamSse', 'createWebSocket', 'createRpcProxy', 'createTypedClient'],
    en: ['Typed client', 'async generator that follows'],
    pt: ['Cliente tipado', 'async generator que segue'],
  },
  'docs/openapi/index.html': {
    shared: ['generateOpenApiDocument', '3.1.0', 'schemaConverter', '{id}'],
    en: ['Generation', 'Serving the document'],
    pt: ['Geração', 'Servir o documento'],
  },
  'docs/middleware/index.html': {
    shared: [
      '@tupik/middleware',
      'MiddlewareHandler',
      'createModule',
      'onRequest',
      'preHandler',
      'onSend',
      'cors',
      'rateLimit',
      'jwt',
      'logger',
      'compress',
      'helmet',
      'requestId',
      'cookies',
      'timing',
      'csrf',
    ],
    en: ['How middleware attaches', 'Pipeline order', `The ${middlewareSlugs.length} middlewares`, 'matched routes', `${middlewareSlugs.length} guides ship today`],
    pt: ['Como o middleware é registrado', 'Ordem do pipeline', `Os ${middlewareSlugs.length} middlewares`, 'rotas casadas', `${middlewareSlugs.length} guias estão disponíveis hoje`],
  },
  'docs/middleware/cors/index.html': {
    shared: ['cors(options?: CorsOptions): MiddlewareHandler', 'CorsOrigin', 'access-control-allow-origin', 'vary: origin'],
    en: ['What it does', 'Install and order', 'Errors and limits', 'When not to use it', 'preflight needs a matched OPTIONS route'],
    pt: ['O que faz', 'Instalar e ordenar', 'Erros e limites', 'Quando não usar', 'preflight precisa de uma rota OPTIONS'],
  },
  'docs/middleware/rate-limit/index.html': {
    shared: ['rateLimit(options: RateLimitOptions): MiddlewareHandler', 'RateLimitStore', 'MemoryStore', 'maxEntries', 'resolveClientIp', 'DurableObjectRateLimitStore', 'CloudflareRateLimitStore', 'RATE_LIMITED', 'ratelimit-remaining'],
    en: ['What it does', 'Install and order', 'Errors and limits', 'When not to use it', 'never trusts IP headers by default', 'default 100 000', 'least-recently-used key first'],
    pt: ['O que faz', 'Instalar e ordenar', 'Erros e limites', 'Quando não usar', 'Nunca confia em headers de IP por padrão', 'padrão 100 000', 'chave menos usada recentemente'],
  },
  'docs/middleware/jwt/index.html': {
    shared: ['jwt(options: JwtOptions): MiddlewareHandler', 'signJwt', 'verifyJwt', 'jwt.claims', 'crypto.subtle', 'clockToleranceSec'],
    en: ['What it does', 'Install and order', 'Errors and limits', 'When not to use it', 'not a session store'],
    pt: ['O que faz', 'Instalar e ordenar', 'Erros e limites', 'Quando não usar', 'não é um session store'],
  },
  'docs/middleware/logger/index.html': {
    shared: ['logger(options?: LoggerOptions): MiddlewareHandler', 'LoggerOptions', 'LogEntry', 'durationMs'],
    en: ['What it does', 'Install and order', 'Errors and limits', 'When not to use it', 'before onError'],
    pt: ['O que faz', 'Instalar e ordenar', 'Erros e limites', 'Quando não usar', 'antes do onError'],
  },
  'docs/middleware/compress/index.html': {
    shared: ['compress(options?: CompressOptions): MiddlewareHandler', 'CompressionStream', 'CompressEncoding', 'vary: accept-encoding'],
    en: ['What it does', 'Install and order', 'Errors and limits', 'When not to use it', 'weakens a strong ETag'],
    pt: ['O que faz', 'Instalar e ordenar', 'Erros e limites', 'Quando não usar', 'enfraquece um ETag forte'],
  },
  'docs/middleware/helmet/index.html': {
    shared: ['helmet(options?: HelmetOptions): MiddlewareHandler', 'HelmetOptions', 'HstsOptions', 'x-content-type-options', 'nosniff'],
    en: ['What it does', 'Install and order', 'Errors and limits', 'When not to use it', 'does not replace application policy'],
    pt: ['O que faz', 'Instalar e ordenar', 'Erros e limites', 'Quando não usar', 'não substitui a política da aplicação'],
  },
  'docs/infra/index.html': {
    shared: [
      '@tupik/infra',
      'createMemoryStorage',
      'namespaced',
      'ttlMs',
      'MemoryStorageOptions',
      'StorageEntryOptions',
      'createLogger',
      'LogLevel',
      'LogSink',
      'LogRecord',
      '[redacted]',
      'createRuntimeTracer',
      'TracerLike',
      'SpanLike',
      'RuntimeTracer',
      'recordException',
    ],
    en: ['Install', 'per-call fields', 'never throws', 'no-op span', 'Limitations'],
    pt: ['Instalar', 'campos da chamada', 'nunca lança', 'span no-op', 'Limitações'],
  },
  'docs/middleware/request-id/index.html': {
    shared: ['requestId(options?: RequestIdOptions): MiddlewareHandler', 'RequestIdOptions', 'x-request-id', "ctx.rawStore.get('requestId')", 'trustIncoming', 'crypto.randomUUID'],
    en: ['What it does', 'Install and order', 'Errors and limits', 'When not to use it', 'trusts an incoming header'],
    pt: ['O que faz', 'Instalar e ordenar', 'Erros e limites', 'Quando não usar', 'confia em um header de entrada'],
  },
  'docs/middleware/cookies/index.html': {
    shared: ['cookies(): MiddlewareHandler', 'parseCookies', 'serializeCookie', 'CookieOptions', "ctx.rawStore.get('cookies')", 'encodeURIComponent', 'SameSite', 'Partitioned'],
    en: ['What it does', 'Install and order', 'Errors and limits', 'When not to use it', 'does not sign or encrypt'],
    pt: ['O que faz', 'Instalar e ordenar', 'Erros e limites', 'Quando não usar', 'não assina nem criptografa'],
  },
  'docs/middleware/timing/index.html': {
    shared: ['timing(options?: TimingOptions): MiddlewareHandler', 'TimingOptions', 'server-timing', 'desc=', 'dur='],
    en: ['What it does', 'Install and order', 'Errors and limits', 'When not to use it', 'bypasses this middleware'],
    pt: ['O que faz', 'Instalar e ordenar', 'Erros e limites', 'Quando não usar', 'passa por fora deste middleware'],
  },
  'docs/middleware/csrf/index.html': {
    shared: ['csrf(options: CsrfOptions): MiddlewareHandler', 'CsrfOptions', 'tupik_csrf', 'x-csrf-token', 'CSRF_INVALID', 'crypto.subtle', 'Origin'],
    en: ['What it does', 'Install and order', 'Errors and limits', 'When not to use it', 'not authentication'],
    pt: ['O que faz', 'Instalar e ordenar', 'Erros e limites', 'Quando não usar', 'não é autenticação'],
  },
  'docs/api/index.html': {
    shared: ['createApp', 'RadixRouter', 'validateSchema', 'serve', 'toEdgeHandler', 'serveBun', 'createClient', 'generateOpenApiDocument', 'createTestApp', 'rateLimit', 'requestId', 'timing', 'TimingOptions', 'csrf', 'CsrfOptions', 'cookies', 'parseCookies', 'serializeCookie'],
    en: ['Packages', 'Signature', 'function', 'is a CLI', 'tupik-lint'],
    pt: ['Pacotes', 'Assinatura', 'função', 'é uma CLI', 'tupik-lint'],
  },
};

test('docs: cada guia cobre seus tópicos em EN e PT-BR', () => {
  for (const [path, { shared, en, pt }] of Object.entries(pageExpectations)) {
    const html = readDistHtml(path);
    for (const needle of shared) {
      assert.ok(html.includes(needle), `"${needle}" ausente em ${path}`);
    }
    const enText = textInLang(html, 'en');
    const ptText = textInLang(html, 'pt-BR');
    for (const needle of en) assert.ok(enText.includes(needle), `EN "${needle}" ausente em ${path}`);
    for (const needle of pt) assert.ok(ptText.includes(needle), `PT-BR "${needle}" ausente em ${path}`);
  }
});

test('api: referência cobre requestId, cookies, parseCookies, serializeCookie, timing e csrf', () => {
  const html = readDistHtml('docs/api/index.html');
  const section = html.match(/<h2 id="middleware">[\s\S]*?<h2 id="testing">/)?.[0] ?? '';
  assert.ok(section, 'seção @tupik/middleware ausente na referência');
  for (const name of ['cors', 'rateLimit', 'jwt', 'logger', 'compress', 'helmet', 'requestId', 'cookies', 'timing', 'csrf', 'parseCookies', 'serializeCookie']) {
    assert.ok(section.includes('<code>' + name + '</code>'), 'export ' + name + ' ausente na referência');
  }
  for (const type of ['CorsOptions', 'RateLimitOptions', 'JwtOptions', 'LoggerOptions', 'CompressOptions', 'HelmetOptions', 'RequestIdOptions', 'CookieOptions', 'TimingOptions', 'CsrfOptions']) {
    assert.ok(section.includes(type), 'tipo ' + type + ' ausente na referência');
  }
});

test('middleware: README, metadados e changeset cobrem os dez middlewares', () => {
  const repo = join(docsDir, '../..');
  const readme = readFileSync(join(repo, 'packages/middleware/README.md'), 'utf8').replace(/\\\|/g, '|');
  for (const signature of [
    'cors(options?: CorsOptions): MiddlewareHandler',
    'rateLimit(options: RateLimitOptions): MiddlewareHandler',
    'jwt(options: JwtOptions): MiddlewareHandler',
    'logger(options?: LoggerOptions): MiddlewareHandler',
    'compress(options?: CompressOptions): MiddlewareHandler',
    'helmet(options?: HelmetOptions): MiddlewareHandler',
    'requestId(options?: RequestIdOptions): MiddlewareHandler',
    'cookies(): MiddlewareHandler',
    'timing(options?: TimingOptions): MiddlewareHandler',
    'csrf(options: CsrfOptions): MiddlewareHandler',
    'parseCookies(header: string | null): Record<string, string>',
    'serializeCookie(name: string, value: string, options?: CookieOptions): string',
  ]) {
    assert.ok(readme.includes(signature), 'assinatura ausente no README: ' + signature);
  }
  const pkg = JSON.parse(readFileSync(join(repo, 'packages/middleware/package.json'), 'utf8'));
  assert.equal(pkg.license, 'MIT');
  assert.equal(pkg.publishConfig?.access, 'public');
  assert.deepEqual(pkg.files, ['dist']);
  assert.deepEqual(Object.keys(pkg.exports ?? {}), ['.']);
  assert.deepEqual(Object.keys(pkg.dependencies ?? {}), ['@tupik/core'], 'apenas a dependência interna do workspace');
  assert.match(pkg.dependencies['@tupik/core'], /^workspace:/);
  for (const name of ['requestId', 'cookies', 'timing', 'csrf']) {
    assert.ok(pkg.description.includes(name), 'descrição do pacote não menciona ' + name);
  }
  // Os changesets foram consumidos na 1.0.0: o grupo fixed e o CHANGELOG da raiz guardam o registro.
  const config = JSON.parse(readFileSync(join(repo, '.changeset/config.json'), 'utf8'));
  assert.equal(config.fixed?.[0]?.length, 17, 'grupo fixed com os 17 pacotes publicáveis');
  assert.ok(config.fixed[0].includes('@tupik/middleware'));
  assert.equal(pkg.version, VERSION);
  const changelog = readFileSync(join(repo, 'CHANGELOG.md'), 'utf8');
  assert.match(changelog, /## 1\.0\.0 \(2026-12-02\)/);
  for (const name of ['requestId', 'cookies', 'timing', 'csrf']) {
    assert.ok(changelog.includes(name), 'CHANGELOG não menciona ' + name);
  }
});

test('docs: o guia Node documenta o fast-path sem alocação de Request nativo', () => {
  const html = readDistHtml('docs/node/index.html');
  const callout = html.match(/<aside class="callout"[\s\S]*?<\/aside>/)?.[0] ?? '';
  assert.match(callout, /lang="en">[\s\S]*Honest limit/);
  assert.match(callout, /lang="pt-BR">[\s\S]*Limite honesto/);
  assert.match(html, /without allocating a native undici/);
  assert.match(html, /Custom headers, streams/);
  assert.doesNotMatch(html, /85–110%|12\.3k|12,3k/);
});

// ---------------------------------------------------------------------------
// Middleware e referência de API
// ---------------------------------------------------------------------------

test('infra: guia existe com canonical https://tupik.org, link para /docs/ e entrada no índice', () => {
  assert.ok(existsSync(join(distDir, 'docs/infra/index.html')), 'docs/infra/index.html ausente');
  const html = readDistHtml('docs/infra/index.html');
  assert.ok(html.includes('<link rel="canonical" href="https://tupik.org/docs/infra/">'), 'canonical do guia infra ausente');
  assert.match(html, /<a[^>]+href="\/docs\/"/, 'link para /docs/ ausente no guia infra');
  const index = readDistHtml('docs/index.html');
  assert.ok(index.includes('href="/docs/infra/"'), 'guia infra ausente do índice /docs/');
});

test('infra: assinaturas reais de storage, logger e tracing em EN e PT-BR', () => {
  const html = readDistHtml('docs/infra/index.html');
  for (const signature of [
    'createMemoryStorage(options?: MemoryStorageOptions): Storage',
    'namespaced(storage, prefix)',
    'createLogger(options?: LoggerOptions): Logger',
    'createRuntimeTracer(options?: TracingOptions): RuntimeTracer',
  ]) {
    const count = html.split(signature).length - 1;
    assert.ok(count >= 2, `assinatura ausente em EN e PT-BR: ${signature} (${count})`);
  }
  for (const name of ['Storage', 'Logger', 'Tracing']) {
    assert.match(html, new RegExp(`<h2[^>]*>${name}</h2>`), `seção h2 ${name} ausente`);
  }
  const callout = html.match(/<aside class="callout"[^>]*aria-label="Known limitations"[\s\S]*?<\/aside>/)?.[0] ?? '';
  assert.match(callout, /lang="en">[\s\S]*by reference/);
  assert.match(callout, /lang="pt-BR">[\s\S]*por referência/);
});

/** Nomes exportados, na mesma ordem de middlewareSlugs. */
const middlewareNames = ['cors', 'rateLimit', 'jwt', 'logger', 'compress', 'helmet', 'requestId', 'cookies', 'timing', 'csrf',
  'session', 'tenant', 'clientIp', 'bodyLimit', 'timeout', 'webhookSignature', 'idempotency', 'captcha', 'apiKey', 'audit', 'errorReporter', 'etag', 'cacheControl', 'edgeCache', 'locale', 'maintenance', 'basicAuth', 'ipAllow', 'tracing'];
const middlewareSlugOf = (name) => middlewareSlugs[middlewareNames.indexOf(name)];
const middlewareSections = [
  ['What it does', 'O que faz'],
  ['Install and order', 'Instalar e ordenar'],
  ['Example', 'Exemplo'],
  ['API', 'API'],
  ['Errors and limits', 'Erros e limites'],
  ['When not to use it', 'Quando não usar'],
];

test('middleware: o overview lista todos os middlewares e o pipeline completo', () => {
  const html = readDistHtml('docs/middleware/index.html');
  const enText = textInLang(html, 'en');
  const ptText = textInLang(html, 'pt-BR');
  for (const name of middlewareNames) {
    assert.ok(enText.includes(name), `"${name}" ausente do texto EN`);
    assert.ok(ptText.includes(name), `"${name}" ausente do texto PT-BR`);
  }
  assert.ok(enText.includes(`The ${middlewareNames.length} middlewares`), 'tabela de middlewares ausente no EN');
  assert.ok(ptText.includes(`Os ${middlewareNames.length} middlewares`), 'tabela de middlewares ausente no PT-BR');
  const pipeline = 'onRequest → body → schema → preHandler → middleware → access → handler → onSend';
  assert.ok(enText.replace(/\s+/g, ' ').includes(pipeline), 'pipeline EN incompleto ou fora de ordem');
  assert.ok(
    ptText.replace(/\s+/g, ' ').includes('onRequest → body → schema → preHandler → middleware → access → handler → onSend'),
    'pipeline PT-BR incompleto ou fora de ordem',
  );
  assert.match(html, /<a[^>]+href="\/docs\/middleware\/cors\/"/, 'link do cors ausente');
  assert.ok(!html.includes('href="/docs/middleware/requestId/"'), 'middleware planejado não pode linkar rota morta');
});

test('middleware: todos os filhos existentes são links e nenhuma linha planejada permanece', () => {
  const html = readDistHtml('docs/middleware/index.html');
  assert.equal((html.match(/<tr data-middleware="/g) ?? []).length, middlewareNames.length);
  for (const name of middlewareNames) {
    const slug = middlewareSlugOf(name);
    const row = html.match(new RegExp(`<tr data-middleware="${name}"[\\s\\S]*?<\\/tr>`))?.[0] ?? '';
    assert.ok(row, `linha ${name} ausente`);
    assert.match(row, new RegExp(`href="/docs/middleware/${slug}/"`), `${name} sem link para o guia`);
    assert.match(row, /data-status="shipped"/, `${name} deveria estar disponível`);
  }
  assert.doesNotMatch(html, /data-status="planned"/, 'nenhum middleware deve ficar planejado');
  assert.doesNotMatch(html, /lang="en">Planned<\/span>/, 'status Planned não pode sobrar no overview');
});

test('middleware: cada filho publica as seis seções, um exemplo e sua assinatura', () => {
  const signatures = {
    cors: 'cors(options?: CorsOptions): MiddlewareHandler',
    'rate-limit': 'rateLimit(options: RateLimitOptions): MiddlewareHandler',
    jwt: 'jwt(options: JwtOptions): MiddlewareHandler',
    logger: 'logger(options?: LoggerOptions): MiddlewareHandler',
    compress: 'compress(options?: CompressOptions): MiddlewareHandler',
    helmet: 'helmet(options?: HelmetOptions): MiddlewareHandler',
    'request-id': 'requestId(options?: RequestIdOptions): MiddlewareHandler',
    cookies: 'cookies(): MiddlewareHandler',
    timing: 'timing(options?: TimingOptions): MiddlewareHandler',
    csrf: 'csrf(options: CsrfOptions): MiddlewareHandler',
    session: escapeHtml('session<TData>(options: SessionOptions): SessionMiddleware<TData>'),
    tenant: escapeHtml('tenant<TTenant>(options: TenantOptions<TTenant>): TenantMiddleware<TTenant>'),
    'client-ip': 'clientIp(options: ClientIpOptions): MiddlewareHandler',
    'body-limit': 'bodyLimit(options: BodyLimitOptions): MiddlewareHandler',
    timeout: 'timeout(options: TimeoutOptions): MiddlewareHandler',
    'webhook-signature': 'webhookSignature(options: WebhookSignatureOptions): MiddlewareHandler',
    idempotency: 'idempotency(options: IdempotencyOptions): MiddlewareHandler',
    captcha: 'captcha(options: CaptchaOptions): MiddlewareHandler',
    'api-key': escapeHtml('apiKey<TPrincipal>(options: ApiKeyOptions<TPrincipal>): ApiKeyMiddleware<TPrincipal>'),
    audit: 'audit(options: AuditOptions): MiddlewareHandler',
    'error-reporter': 'errorReporter(options: ErrorReporterOptions): MiddlewareHandler',
    etag: 'etag(options?: EtagOptions): MiddlewareHandler',
    'cache-control': 'cacheControl(options: CacheControlOptions): MiddlewareHandler',
    'edge-cache': 'edgeCache(options: EdgeCacheOptions): MiddlewareHandler',
    locale: escapeHtml('locale<TLocale>(options: LocaleOptions<TLocale>): LocaleMiddleware<TLocale>'),
    maintenance: 'maintenance(options: MaintenanceOptions): MiddlewareHandler',
    'basic-auth': 'basicAuth(options: BasicAuthOptions): MiddlewareHandler',
    'ip-allow': 'ipAllow(options: IpAllowOptions): MiddlewareHandler',
    tracing: 'tracing(options: TracingMiddlewareOptions): MiddlewareHandler',
  };
  for (const slug of middlewareSlugs) {
    const html = readDistHtml(`docs/middleware/${slug}/index.html`);
    for (const [en, pt] of middlewareSections) {
      assert.ok(
        html.includes(`<h2><span lang="en">${en}</span><span lang="pt-BR">${pt}</span></h2>`),
        `seção "${en}" ausente ou sem par em middleware/${slug}`,
      );
    }
    assert.match(html, /<pre[^>]*>[\s\S]*?<\/pre>/, `exemplo em <pre> ausente em middleware/${slug}`);
    const signature = signatures[slug];
    assert.ok(html.split(signature).length - 1 >= 2, `assinatura fora de EN/PT em middleware/${slug}: ${signature}`);
    assert.match(html, /\.use\(/, `uso de .use( ausente em middleware/${slug}`);
  }
});

test('middleware: cada filho mantém a limitação honesta do seu middleware', () => {
  const limits = {
    cors: [/matched OPTIONS route/, /rota OPTIONS/],
    'rate-limit': [/never trusts IP headers by default/, /Nunca confia em headers de IP/],
    jwt: [/not a session store/, /não é um session store/],
    logger: [/before onError/, /antes do onError/],
    compress: [/weakens a strong ETag/, /enfraquece um ETag forte/],
    helmet: [/does not replace application policy/, /não substitui a política da aplicação/],
    'request-id': [/trusts an incoming header/, /confia em um header de entrada/],
    cookies: [/does not sign or encrypt/, /não assina nem criptografa/],
    timing: [/bypasses this middleware/, /passa por fora deste middleware/],
    csrf: [/not authentication/, /não é autenticação/],
    session: [/not authorization/, /não é autorização/],
    tenant: [/not that each record belongs to it/, /não se cada registro pertence a ele/],
    'client-ip': [/any client can forge these headers/, /qualquer cliente forja esses headers/],
    'body-limit': [/stream straight to storage/, /transmita direto para o storage/],
    timeout: [/Not for streaming responses/, /Não serve para respostas em stream/],
    'webhook-signature': [/no signature over the body/, /não assina o corpo/],
    idempotency: [/does not make the handler itself transactional/, /Não torna o handler transacional/],
    captcha: [/not authentication or a rate limit/, /não é autenticação nem limite de requisições/],
    'api-key': [/never use it for passwords/, /nunca use para senhas/],
    audit: [/records access, not content/, /registra acesso, não conteúdo/],
    'error-reporter': [/sends no stack traces/, /não envia stack traces/],
    etag: [/hashing still runs the handler/, /o hash ainda roda o handler/],
    'cache-control': [/does not add Vary/, /não adiciona Vary/],
    locale: [/only picks a locale/, /só escolhe o locale/],
    maintenance: [/only covers routes this app serves/, /só cobre as rotas que este app serve/],
    'basic-auth': [/sends the password on every request/, /envia a senha em toda requisição/],
    'ip-allow': [/An IP is not an identity/, /Um IP não é identidade/],
  };
  for (const [slug, [en, pt]] of Object.entries(limits)) {
    const html = readDistHtml(`docs/middleware/${slug}/index.html`);
    const article = html.match(/<article[^>]*class="docs-guide"[\s\S]*?<\/article>/)?.[0] ?? '';
    const enText = textInLang(article, 'en');
    const ptText = textInLang(article, 'pt-BR');
    assert.match(enText, en, `limitação EN ausente em middleware/${slug}`);
    assert.match(ptText, pt, `limitação PT-BR ausente em middleware/${slug}`);
  }
});

test('middleware: o overview mantém o bypass honesto do engine em EN e PT-BR', () => {
  const html = readDistHtml('docs/middleware/index.html');
  const callout = html.match(/<aside class="callout"[^>]*aria-label="Known limitations"[\s\S]*?<\/aside>/)?.[0] ?? '';
  assert.ok(callout, 'callout de limitações ausente');
  assert.match(callout, /lang="en">[\s\S]*matched routes[\s\S]*onError/);
  assert.match(callout, /lang="pt-BR">[\s\S]*rotas casadas[\s\S]*onError/);
});

test('middleware: tabelas de API são regiões focáveis e o código quebra sem estourar a página', () => {
  for (const slug of ['middleware', ...middlewareSlugs.map((name) => `middleware/${name}`)]) {
    const html = readDistHtml(`docs/${slug}/index.html`);
    const wraps = html.match(/<div[^>]*class="api-table-wrap"[^>]*>/g) ?? [];
    assert.ok(wraps.length > 0, `nenhuma tabela de API em ${slug}`);
    for (const wrap of wraps) {
      assert.match(wrap, /tabindex="0"/, `tabindex ausente em ${slug}`);
      assert.match(wrap, /role="region"/, `role=region ausente em ${slug}`);
      assert.match(wrap, /aria-label="[^"]+"/, `aria-label ausente em ${slug}`);
      assert.match(wrap, /data-aria-pt="[^"]+"/, `aria-label sem PT-BR em ${slug}`);
    }
  }
  const css = readDistCss();
  const scope = '.docs-guide[data-doc-section=middleware]';
  const wrap = ruleBody(css, `${scope} .api-table-wrap`) ?? '';
  assert.match(wrap, /max-width:100%/, 'a tabela deve caber na coluna');
  const cells = ruleBody(css, `${scope} .api-table td code`) ?? '';
  assert.match(cells, /white-space:normal/, 'código de célula deve quebrar linha');
  assert.match(cells, /overflow-wrap:anywhere/, 'código de célula deve quebrar em qualquer ponto');
  const first = ruleBody(css, `${scope} .api-table td:first-child code`) ?? '';
  assert.match(first, /white-space:normal/, 'primeira coluna não pode usar nowrap');
  assert.match(first, /overflow-wrap:anywhere/, 'primeira coluna deve quebrar em qualquer ponto');
});

test('docs: o artigo declara a seção e o ajuste de tabela fica restrito aos guias de middleware', () => {
  for (const slug of allDocSlugs) {
    const article = readDistHtml(`docs/${slug}/index.html`).match(/<article[^>]*class="docs-guide"[^>]*>/)?.[0] ?? '';
    assert.ok(article, `article ausente em ${slug}`);
    assert.ok(article.includes(`data-doc-section="${sectionOf(slug)}"`), `data-doc-section=${sectionOf(slug)} ausente em ${slug}`);
  }
  const css = readDistCss();
  assert.ok(
    ruleBody(css, '.docs-guide[data-doc-section=middleware] .api-table-wrap'),
    'ajuste de tabela escopado aos guias de middleware ausente',
  );
  assert.equal(ruleBody(css, '.docs-guide .api-table-wrap'), undefined, 'regra de tabela global não pode voltar');
});

/** Seções da referência de API, na ordem renderizada: uma por pasta de tupik-monorepo/packages. */
const apiPackages = [
  '@tupik/core', '@tupik/schema', '@tupik/node', '@tupik/edge', '@tupik/bun', '@tupik/uws', '@tupik/client', '@tupik/hono',
  '@tupik/middleware', '@tupik/infra', '@tupik/env', '@tupik/openapi', '@tupik/testing', '@tupik/lint',
  '@tupik/mcp', '@tupik/password', 'create-tupik',
];

test('api: a referência lista os 17 pacotes, cada um com seção própria', () => {
  const html = readDistHtml('docs/api/index.html');
  const sections = html.match(/<section class="api-package"/g) ?? [];
  assert.equal(sections.length, apiPackages.length);
  const dirs = frameworkPackageDirs();
  assert.equal(apiPackages.length, dirs.length, 'a referência deve cobrir todas as pastas de packages/');
  for (const pkg of apiPackages) {
    const id = pkg.replace('@tupik/', '');
    assert.ok(html.includes(`<h2 id="${id}">${pkg}</h2>`), `seção ${pkg} ausente`);
    assert.ok(html.includes(`href="#${id}"`), `âncora #${id} ausente do índice`);
  }
});

test('api: exports dos src/index.ts aparecem na referência', () => {
  const html = readDistHtml('docs/api/index.html');
  for (const name of [
    'createModule', 'ModuleBuilder', 'TupikApp', 'MatchState', 'HttpError', 'compose', 'createContext',
    'compileSerializer', 'problemResponse', 'dispatch', 'toWebRequest', 'sendResponse', 'NodeRequest',
    'createEdgeWorker', 'getEnv', 'createBunHandler', 'serveUws', 'createUwsHandler', 'requestUrl', 'createTypedClient', 'createRpcProxy', 'streamSse',
    'createWebSocket', 'toOpenApiPath', 'cors', 'jwt', 'signJwt', 'helmet', 'compress', 'logger', 'MemoryStore',
    'createTestApp', 'InjectOptions', 'InjectResponse',
    'createMemoryStorage', 'namespaced', 'createLogger', 'createRuntimeTracer', 'requestId', 'timing',
    'createRedactor', 'session', 'tenant', 'clientIp', 'getClientIp', 'bodyLimit', 'timeout', 'getSignal', 'webhookSignature',
    'idempotency', 'captcha', 'apiKey', 'generateApiKey', 'hashApiKey', 'audit', 'errorReporter', 'etag', 'cacheControl',
    'locale', 'maintenance', 'basicAuth', 'ipAllow', 'getRawBody', 'getTenantId',
    'EdgeWorker', 'EdgeWorkerHandlers', 'QueueConsumer', 'QueueFailure', 'ScheduledControllerLike', 'MessageBatchLike',
    'MessageLike', 'ForwardableEmailMessageLike',
  ]) {
    assert.ok(html.includes(`<code>${name}</code>`), `export ${name} ausente`);
  }
});

// ---------------------------------------------------------------------------
// Regras de conteúdo: travessão, access nos exemplos, links internos
// ---------------------------------------------------------------------------

/** Texto puro dos blocos de código (<pre>) de um HTML, com entidades decodificadas. */
function codeBlocks(html) {
  const decode = (text) =>
    text.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
  return [...html.matchAll(/<pre[^>]*>([\s\S]*?)<\/pre>/g)].map((match) => decode(match[1].replace(/<[^>]+>/g, '')));
}

test('nenhuma página usa travessão (— ou –) em texto, código, títulos ou atributos', () => {
  for (const path of allHtmlPaths) {
    const html = readDistHtml(path);
    const found = html.match(/.{0,40}[—–].{0,40}/g) ?? [];
    assert.deepEqual(found, [], `travessão em ${path}`);
  }
});

test('todo exemplo que declara rota declara access (na rota ou como padrão do módulo)', () => {
  let checked = 0;
  for (const path of allHtmlPaths) {
    for (const code of codeBlocks(readDistHtml(path))) {
      const handlers = code.match(/\bhandler\s*:/g)?.length ?? 0;
      if (handlers === 0) continue;
      checked += 1;
      const moduleDefault = /\.access\(|createModule\([^)]*\{\s*access\s*:/.test(code);
      const rules = code.match(/\baccess\s*:/g)?.length ?? 0;
      assert.ok(moduleDefault || rules >= handlers, `exemplo com ${handlers} rota(s) e ${rules} access em ${path}:\n${code.slice(0, 400)}`);
    }
  }
  assert.ok(checked > 40, `poucos exemplos de rota conferidos: ${checked}`);
});

test('nenhum link interno quebrado: toda página e toda âncora existem no build', () => {
  const ids = new Map(allHtmlPaths.map((path) => [publicPath(path), new Set([...readDistHtml(path).matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]))]));
  for (const path of allHtmlPaths) {
    const html = bodyMarkup(readDistHtml(path));
    for (const [, href] of html.matchAll(/\shref="([^"]+)"/g)) {
      if (/^(?:https?:|mailto:)/.test(href)) continue;
      const [target, hash] = href.split('#');
      const page = target === '' ? publicPath(path) : target.split('?')[0];
      if (page.startsWith('/ui/')) {
        // Seção do Tupik UI: os links internos dela são conferidos em test/ui.test.mjs.
        assert.ok(existsSync(join(distDir, page, page.endsWith('/') ? 'index.html' : '')), `página ${page} ausente (link em ${path})`);
        continue;
      }
      if (/\.[a-z0-9]+$/i.test(page)) {
        assert.ok(existsSync(join(distDir, page)), `arquivo ${page} ausente (link em ${path})`);
        continue;
      }
      assert.ok(ids.has(page), `página ${page} ausente (link em ${path})`);
      if (hash) assert.ok(ids.get(page).has(hash), `âncora ${href} ausente (link em ${path})`);
    }
  }
});

test('cada página nova tem o par PT-BR completo, sem "mesmo texto do inglês"', () => {
  for (const path of allHtmlPaths) {
    const pt = textInLang(readDistHtml(path), 'pt-BR');
    assert.doesNotMatch(pt, /Mesmo (?:código|exemplo) d[ao] (?:exemplo|versão) em inglês|same as (?:the )?EN/i, `tradução pendente em ${path}`);
  }
});

// ---------------------------------------------------------------------------
// Busca (Pagefind): campo no header das docs e índice estático por idioma
// ---------------------------------------------------------------------------

const guideHtmlPaths = docHtmlPaths().filter((path) => path !== 'docs/index.html');

test('as páginas de /docs/ e a home trazem o campo de busca no header', () => {
  for (const path of docHtmlPaths()) {
    const html = readDistHtml(path);
    const header = html.match(/<header class="site-header"[\s\S]*?<\/header>/)?.[0] ?? '';
    assert.match(header, /<div class="docs-search" role="search"[^>]*data-aria-pt="Buscar na documentação"/, `busca ausente no header de ${path}`);
    assert.match(header, /<label class="visually-hidden" for="docs-search-input">/, `label da busca ausente em ${path}`);
    assert.match(header, /<input id="docs-search-input"[^>]*role="combobox"[^>]*aria-controls="docs-search-results"[^>]*aria-keyshortcuts="\/"/, `combobox da busca incompleto em ${path}`);
    assert.match(header, /id="docs-search-results"[^>]*role="listbox"/, `lista de resultados ausente em ${path}`);
  }
  assert.match(readDistHtml('index.html'), /docs-search-input/, 'busca ausente do header da home');
});

test('só o artigo de cada guia entra no índice (header, sidebar, TOC e footer ficam de fora)', () => {
  for (const path of guideHtmlPaths) {
    const html = readDistHtml(path);
    const bodies = html.match(/data-pagefind-body/g) ?? [];
    assert.equal(bodies.length, 1, `esperado um data-pagefind-body em ${path}`);
    const article = html.match(/<article class="docs-guide"[^>]*>/)?.[0] ?? '';
    assert.match(article, /data-pagefind-body/, `data-pagefind-body fora do artigo em ${path}`);
    assert.match(article, /data-title-en="[^"]+" data-title-pt="[^"]+"/, `títulos do índice ausentes em ${path}`);
    assert.match(html, /<p class="docs-guide__eyebrow" data-pagefind-ignore>/, `eyebrow indexado em ${path}`);
  }
  for (const path of ['index.html', 'docs/index.html']) {
    assert.doesNotMatch(readDistHtml(path), /data-pagefind-body/, `${path} não deveria entrar no índice`);
  }
});

test('o build gera o índice Pagefind com um idioma por variante e todas as páginas de guia', () => {
  const entry = JSON.parse(readFileSync(join(distDir, 'pagefind', 'pagefind-entry.json'), 'utf8'));
  assert.ok(existsSync(join(distDir, 'pagefind', 'pagefind.js')), 'pagefind.js ausente');
  assert.deepEqual(Object.keys(entry.languages).sort(), ['en', 'pt-br']);
  assert.equal(entry.languages.en.page_count, guideHtmlPaths.length + uiDocCount + 4);
  assert.equal(entry.languages['pt-br'].page_count, guideHtmlPaths.length + uiDocCount + 4);
});

/** Roda o pagefind.js do build no Node, com o <html lang> pedido e fetch lendo de dist/. */
async function searchIndex(lang, query) {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url) => new Response(readFileSync(fileURLToPath(String(url))));
  globalThis.document = { currentScript: null, querySelector: () => ({ getAttribute: () => lang }) };
  try {
    // Query string diferente = instância nova do módulo, com o idioma desta chamada.
    const pagefind = await import(`${new URL(`file://${join(distDir, 'pagefind', 'pagefind.js')}`).href}?lang=${lang}`);
    const response = await pagefind.search(query);
    return Promise.all(response.results.map((result) => result.data()));
  } finally {
    globalThis.fetch = realFetch;
    delete globalThis.document;
  }
}

test('a busca encontra "classify" e "BOLA" nos dois idiomas, com links e títulos do idioma', async () => {
  for (const [lang, suffix, title] of [
    ['en', '/', 'Security model'],
    ['pt-BR', '/?lang=pt-BR', 'Modelo de segurança'],
  ]) {
    for (const query of ['classify', 'BOLA']) {
      const results = await searchIndex(lang, query);
      assert.ok(results.length > 0, `"${query}" sem resultado em ${lang}`);
      assert.ok(results.every((result) => result.url.endsWith(suffix)), `URLs de ${lang} sem ${suffix} para "${query}"`);
      if (query === 'BOLA') {
        assert.ok(results.some((result) => result.url.endsWith(`/docs/security${suffix}`) && result.meta.title === title), `"BOLA" não acha ${title}`);
      }
    }
  }
});

// ---------------------------------------------------------------------------
// Task 5: sidebar de docs agrupada e colapsável (markup único, details nativo)
// ---------------------------------------------------------------------------

describe('Task 5: sidebar de docs agrupada e colapsável', () => {
  /** Todas as <nav class="docs-sidebar"> da página (Task 5: exatamente uma). */
  const sidebarsOf = (html) => [...html.matchAll(/<nav[^>]*class="docs-sidebar"[\s\S]*?<\/nav>/g)].map((match) => match[0]);

  /** Grupos <details> da sidebar: [id, tag de abertura, bloco completo]. */
  const groupsOf = (sidebar) =>
    [...sidebar.matchAll(/<details([^>]*)data-docs-section="([a-z]+)"([^>]*)>([\s\S]*?)<\/details>/g)].map((match) => ({
      id: match[2],
      openTag: `<details${match[1]}data-docs-section="${match[2]}"${match[3]}>`,
      block: match[0],
      body: match[4],
    }));

  test('renderiza os 6 grupos nomeados pelo summary bilíngue (sem aria-label duplicado no details)', () => {
    for (const slug of allDocSlugs) {
      const [sidebar] = sidebarsOf(readDistHtml(`docs/${slug}/index.html`));
      assert.ok(sidebar, `sidebar ausente em ${slug}`);
      const groups = groupsOf(sidebar);
      assert.deepEqual(
        groups.map((group) => group.id),
        docSections.map(([id]) => id),
        `seis grupos nomeados na ordem em ${slug}`,
      );
      for (const [id, en, pt] of docSections) {
        const group = groups.find((candidate) => candidate.id === id);
        assert.doesNotMatch(group.openTag, /aria-label|data-aria-/, `grupo ${id} duplica o nome do summary no details em ${slug}`);
        assert.match(
          group.body,
          new RegExp(`<summary class="docs-nav__summary"><span lang="en">${en}</span><span lang="pt-BR">${pt}</span></summary>`),
          `summary bilíngue do grupo ${id} ausente em ${slug}`,
        );
      }
    }
  });

  test('nenhum item duplicado no DOM: um único nav, cada href uma vez, sem drawer', () => {
    for (const slug of allDocSlugs) {
      const html = readDistHtml(`docs/${slug}/index.html`);
      const sidebars = sidebarsOf(html);
      assert.equal(sidebars.length, 1, `esperada uma sidebar em ${slug}, encontradas ${sidebars.length}`);
      assert.doesNotMatch(html, /data-docs-sidebar="(?:desktop|mobile)"/, `cópia desktop/mobile restante em ${slug}`);
      assert.doesNotMatch(html, /docs-drawer/, `drawer duplicado restante em ${slug}`);
      const hrefs = [...sidebars[0].matchAll(/href="([^"]+)"/g)].map((match) => match[1]);
      assert.deepEqual(
        hrefs,
        [...orderedDocSlugs.map((entry) => `/docs/${entry}/`), '/docs/'],
        `sidebar de ${slug} deve listar cada guia uma vez + índice`,
      );
      assert.equal(new Set(hrefs).size, hrefs.length, `href duplicado na sidebar de ${slug}`);
    }
  });

  test('aria-current="page" só no link atual, dentro do grupo atual, que nasce open', () => {
    for (const slug of allDocSlugs) {
      const [sidebar] = sidebarsOf(readDistHtml(`docs/${slug}/index.html`));
      assert.equal((sidebar.match(/aria-current="page"/g) ?? []).length, 1, `um aria-current por sidebar em ${slug}`);
      assert.match(sidebar, new RegExp(`href="/docs/${slug}/"[^>]*aria-current="page"`), `item atual sem aria-current em ${slug}`);
      const groups = groupsOf(sidebar);
      const current = groups.find((group) => group.id === sectionOf(slug));
      assert.ok(current, `grupo atual ausente em ${slug}`);
      assert.match(current.openTag, /(?:^|\s)open(?:=|\s|>)/, `grupo atual deve nascer open em ${slug}`);
      assert.match(current.body, new RegExp(`href="/docs/${slug}/"[^>]*aria-current="page"`), `link atual fora do grupo aberto em ${slug}`);
      for (const group of groups) {
        if (group.id !== sectionOf(slug)) assert.doesNotMatch(group.openTag, /(?:^|\s)open(?:=|\s|>)/, `grupo ${group.id} não deveria nascer open em ${slug}`);
      }
    }
  });

  test('colapsável nativo sem JS: details/summary na ordem do DOM, foco visível e alvos coarse de 44px', () => {
    const html = readDistHtml('docs/router/index.html');
    const [sidebar] = sidebarsOf(html);
    assert.doesNotMatch(sidebar, /aria-expanded/, 'details nativo dispensa aria-expanded');
    // Ordem de tabulação = ordem do DOM: summary do grupo, links do grupo, próximo summary; índice por último.
    const summaries = [...sidebar.matchAll(/<summary class="docs-nav__summary">/g)].map((match) => match.index);
    assert.equal(summaries.length, docSections.length, 'um summary por grupo');
    const groups = groupsOf(sidebar);
    groups.forEach((group, index) => {
      const firstLink = group.body.indexOf('<a ');
      assert.ok(firstLink > 0, `links do grupo ${group.id} ausentes`);
      if (index + 1 < groups.length) {
        const nextSummary = sidebar.indexOf('<summary class="docs-nav__summary">', summaries[index] + 1);
        assert.ok(summaries[index] < summaries[index + 1] && nextSummary === summaries[index + 1], 'summaries fora de ordem');
      }
    });
    assert.ok(sidebar.indexOf('href="/docs/"') > summaries[summaries.length - 1], 'link do índice deve fechar a sidebar');
    const css = readDistCss();
    assert.match(ruleBody(css, '.docs-nav__summary') ?? '', /display:flex/, 'summary deve ser linha flexível em largura total');
    assert.match(ruleBody(css, '.docs-nav__summary:focus-visible') ?? '', /outline:2px solid var\(--tk-primary\)/, 'foco visível do summary ausente');
    const coarse = mediaBlocks(css, 'pointer:\\s*coarse');
    assert.match(coarse, /\.docs-nav__summary\{[^}]*min-height:2\.75rem/, 'summary sem alvo coarse de 44px');
    assert.match(coarse, /\.docs-sidebar a,\.docs-toc__link\{display:flex\}/, 'links da sidebar devem manter display:flex no coarse');
  });

  test('desktop abre todos os grupos por enhancement; CSS sticky sem drawer', () => {
    const html = readDistHtml('docs/quickstart/index.html');
    const script = html.match(/<script[^>]*data-docs-sidebar-script[^>]*>([\s\S]*?)<\/script>/)?.[1] ?? '';
    assert.ok(script, 'script de enhancement da sidebar ausente');
    assert.match(script, /docs-nav__group/, 'enhancement deve mirar os grupos');
    assert.match(script, /matchMedia\(\s*['"]\(min-width:\s*56\.0625rem\)['"]\s*\)/, 'enhancement deve respeitar o breakpoint desktop');
    assert.match(script, /\.open\s*=\s*true/, 'enhancement deve abrir os grupos no desktop');
    const css = readDistCss();
    const desktop = mediaBlocks(css, 'min-width:\\s*56\\.0625rem');
    assert.match(desktop, /\.docs-sidebar\{[^}]*position:sticky/, 'sidebar desktop deve ser sticky no markup único');
    assert.doesNotMatch(desktop, /docs-drawer/, 'drawer não pode sobrar no CSS desktop');
  });
});


// ---------------------------------------------------------------------------
// Task 3: hero radix interativo na home (redesign)
// `describe` vem do import do topo do arquivo (mesmo import usado pelo bloco Task 5).
// ---------------------------------------------------------------------------

describe('Task 3 — hero radix interativo', () => {
  test('framework contém nós data-seg, input rotulado com default e texto da árvore sem script', () => {
    const html = readDistHtml('framework/index.html');
    const hero = html.match(/<section[^>]*class="hero landing-hero[\s\S]*?<\/section>/)?.[0] ?? '';
    assert.ok(hero, 'hero ausente');
    // Sem script: bodyMarkup remove <script>/<style>; a árvore inteira fica no HTML.
    const markup = bodyMarkup(hero);
    const segs = [...markup.matchAll(/data-seg="([^"]+)"/g)].map((match) => match[1]);
    for (const seg of ['/', 'health', 'users', ':id', 'posts', '*path']) {
      assert.ok(segs.includes(seg), `data-seg="${seg}" ausente do hero`);
    }
    for (const needed of ['/health', '/users/:id', '/users/:id/posts', 'posts']) {
      assert.ok(markup.includes(needed), `texto da árvore "${needed}" ausente sem script`);
    }
    // Input rotulado, default /users/:id/posts, saída ligada por aria-describedby.
    assert.match(markup, /<label[^>]+for="radix-hero-path"[^>]*>[\s\S]*?<\/label>/, 'label do input do path ausente');
    const input = markup.match(/<input[^>]*\bid="radix-hero-path"[^>]*>/)?.[0] ?? '';
    assert.ok(input, 'input do path ausente');
    assert.match(input, /value="\/users\/:id\/posts"/, 'default do input deve ser /users/:id/posts');
    assert.match(input, /aria-describedby="radix-hero-output"/, 'input sem aria-describedby para a saída');
    const output = markup.match(/<p[^>]*\bid="radix-hero-output"[^>]*>[\s\S]*?<\/p>/)?.[0] ?? '';
    assert.ok(output, 'saída do hero ausente');
    for (const needed of ['users', ':id', 'posts', '/users/:id/posts']) {
      assert.ok(output.includes(needed), `saída sem "${needed}"`);
    }
    assert.match(output, /\(3\)/, 'saída deve trazer a contagem determinística de segmentos');
    // Sem alegação de latência inventada no hero interativo.
    assert.doesNotMatch(hero, /\b\d+(?:[.,]\d+)?\s*ns\b/, 'hero não pode inventar custo em ns');
  });

  test('hero: highlight por classe/token, script liga input aos segmentos e reduced-motion não anima', () => {
    const css = readDistCss();
    const segOn = ruleBody(css, '.radix-seg.is-on .router-diagram__route') ?? '';
    assert.match(segOn, /stroke:var\(--tk-primary\)/, 'destaque do segmento deve usar --tk-primary');
    assert.doesNotMatch(segOn, /#[0-9a-f]{3,8}\b/i, 'destaque sem cor solta (hex)');
    // O minificador pode fundir regras de mesmo corpo em lista de seletores.
    assert.match(css, /\.radix-seg\.is-on \.radix-seg__label[^{]*\{[^}]*fill:var\(--tk-primary\)/, 'rótulo destacado deve usar --tk-primary');
    const reduced = mediaBlocks(css, 'prefers-reduced-motion\\s*:\\s*reduce');
    assert.ok(reduced, 'bloco prefers-reduced-motion ausente');
    assert.match(reduced, /\.radix-hero[^{]*\{[^}]*transition:none/, 'transição do hero deve desligar em reduced-motion');
    const html = readDistHtml('framework/index.html');
    const script = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map((match) => match[1]).find((text) => text.includes('data-seg')) ?? '';
    assert.ok(script, 'script do hero radix ausente');
    assert.match(script, /addEventListener\(\s*['"`]input['"`]/, 'script deve reagir ao evento input');
    assert.match(script, /prefers-reduced-motion/, 'script deve respeitar prefers-reduced-motion');
  });

  test('375px sem scroll horizontal (asserção estrutural de CSS/DOM)', () => {
    const css = readDistCss();
    // SVG fluido, wrapper sem largura mínima e input ocupando a coluna sem estourar.
    assert.match(ruleBody(css, '.router-diagram') ?? '', /width:100%/, 'SVG deve ser fluido (width:100%)');
    assert.match(ruleBody(css, '.radix-hero') ?? '', /min-width:0/, 'wrapper do hero deve ter min-width:0');
    const input = ruleBody(css, '.radix-hero__input') ?? '';
    assert.match(input, /width:100%/, 'input deve ocupar a largura da coluna');
    assert.match(input, /box-sizing:border-box/, 'input deve usar box-sizing:border-box');
    const output = ruleBody(css, '.radix-hero__output') ?? '';
    assert.match(output, /overflow-wrap:anywhere/, 'saída longa deve quebrar em vez de estourar');
    // Copy primeiro no DOM e na leitura em todos os tamanhos; o painel da demo
    // é uma única superfície elevada (diagrama + caption + input + resultado).
    const html = readDistHtml('framework/index.html');
    const heroSection = html.match(/<section[^>]*class="hero landing-hero[\s\S]*?<\/section>/)?.[0] ?? '';
    assert.ok(heroSection.indexOf('landing-hero-copy') >= 0 && heroSection.indexOf('landing-hero-copy') < heroSection.indexOf('data-radix-hero'), 'copy deve preceder o painel no DOM');
    assert.doesNotMatch(ruleBody(css, '.radix-hero') ?? '', /(?:^|;)order:/, 'painel não deve trocar de lugar por order');
    assert.doesNotMatch(ruleBody(css, '.landing-hero-copy') ?? '', /(?:^|;)order:/, 'copy não deve trocar de lugar por order');
    const panel = ruleBody(css, '.radix-hero') ?? '';
    assert.match(panel, /background:var\(--tk-surface\)/, 'painel da demo deve ter superfície própria');
    assert.match(panel, /border:1px solid var\(--tk-border-strong\)/, 'painel da demo deve ter borda');
    assert.match(panel, /border-radius:/, 'painel da demo deve ter raio');
    assert.match(ruleBody(css, '.hero__caption') ?? '', /font-size:\.?875rem/, 'caption deve ter ao menos 13px');
    const compact = mediaBlocks(css, 'max-width:\\s*64rem');
    assert.match(compact, /\.landing-hero-grid\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)/, 'hero deve virar uma coluna em telas compactas');
  });

  test('comportamento: deep paths fora de posts não atravessam o segmento posts', () => {
    const html = readDistHtml('framework/index.html');
    const script = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map((match) => match[1]).find((text) => text.includes('data-seg')) ?? '';
    assert.ok(script, 'script do hero radix ausente');

    const fakeNode = (dataset) => {
      const classes = new Set();
      return {
        dataset,
        textContent: '',
        value: '',
        _classes: classes,
        _listeners: {},
        classList: {
          toggle: (name, on) => {
            if (on) classes.add(name);
            else classes.delete(name);
          },
          add: (name) => classes.add(name),
          remove: (name) => classes.delete(name),
          contains: (name) => classes.has(name),
        },
        addEventListener(type, fn) {
          this._listeners[type] = fn;
        },
      };
    };
    const segs = ['/', 'health', 'users', ':id', 'posts', '*path'].map((seg) => fakeNode({ seg }));
    const edges = ['health', 'users', '*path', ':id', 'posts'].map((edge) => fakeNode({ edge }));
    const input = fakeNode({});
    input.value = '/users/:id/posts';
    const output = fakeNode({});
    const rootEl = {
      querySelector: (sel) => (sel.includes('input') ? input : output),
      querySelectorAll: (sel) => (sel.includes('data-seg') ? segs : edges),
    };
    const document = { querySelector: () => rootEl, documentElement: { dataset: { lang: 'en' } } };
    const window = {
      // reduced-motion: o estado final aplica na hora, sem timers.
      matchMedia: () => ({ matches: true }),
      setTimeout: (fn, ms) => setTimeout(fn, ms),
      clearTimeout: (id) => clearTimeout(id),
    };
    vm.runInNewContext(script, { window, document, setTimeout, clearTimeout });

    const resolveViaUi = (path) => {
      input.value = path;
      input._listeners['input']();
      return {
        on: segs.filter((node) => node._classes.has('is-on')).map((node) => node.dataset.seg),
        text: output.textContent,
      };
    };

    // A regressão: terceiro segmento comments não pode destacar posts.
    const deep = resolveViaUi('/users/7/comments/extra');
    assert.ok(!deep.on.includes('posts'), `/users/7/comments/extra não pode atravessar posts (veio: ${deep.on.join(',')})`);
    assert.equal(deep.text, 'Segments: users → :id → *path (3). Destination: *path (wildcard fallback).');

    const cases = [
      ['/users/7/posts', ['users', ':id', 'posts'], 'Segments: users → :id → posts (3). Destination: /users/:id/posts.'],
      ['/users/7/posts/9', ['users', ':id', 'posts', '*path'], 'Segments: users → :id → posts → *path (4). Destination: *path (wildcard fallback).'],
      ['/users/7/comments', ['users', ':id', '*path'], 'Segments: users → :id → *path (3). Destination: *path (wildcard fallback).'],
      // `com` é prefixo de segmento, não o segmento: sem match parcial, cai no curinga.
      ['/users/7/com', ['users', ':id', '*path'], 'Segments: users → :id → *path (3). Destination: *path (wildcard fallback).'],
      ['/users', ['users', '*path'], 'Segments: users → *path (2). Destination: *path (wildcard fallback).'],
      ['/', ['*path'], 'Segments: *path (1). Destination: *path (wildcard fallback).'],
      ['/desconhecido', ['*path'], 'Segments: *path (1). Destination: *path (wildcard fallback).'],
      ['/health', ['health'], 'Segments: health (1). Destination: /health.'],
      ['/health/extra', ['*path'], 'Segments: *path (1). Destination: *path (wildcard fallback).'],
    ];
    for (const [path, traversed, text] of cases) {
      const got = resolveViaUi(path);
      assert.deepEqual(got.on.filter((seg) => seg !== '/'), traversed, `${path}: segmentos destacados`);
      assert.equal(got.text, text, `${path}: saída`);
    }
  });
});

// ---------------------------------------------------------------------------
// Task 4: busca global no header e botão copiar em todo CodeBlock
// ---------------------------------------------------------------------------

describe('Task 4: busca global + copiar em todo CodeBlock', () => {
  test('Task 4: /, /ui/ e /metrics/ trazem a busca no header, com o atalho / guardado para inputs', () => {
    for (const path of ['index.html', 'ui/index.html', 'metrics/index.html', 'docs/quickstart/index.html']) {
      const html = readDistHtml(path);
      const header = html.match(/<header class="site-header"[\s\S]*?<\/header>/)?.[0] ?? '';
      assert.match(header, /<div class="docs-search" role="search"/, `busca ausente no header de ${path}`);
      assert.match(header, /<input id="docs-search-input"[^>]*role="combobox"[^>]*aria-controls="docs-search-results"[^>]*aria-keyshortcuts="\//, `combobox da busca incompleto em ${path}`);
      assert.match(html, /closest\(`input, textarea, select,/, `guarda do atalho / contra inputs ausente em ${path}`);
    }
    // O CSS ligado por /ui/ (shell.css via UiLayout) precisa trazer a busca estilizada, painel incluso.
    const uiCss = [...readDistHtml('ui/index.html').matchAll(/<link[^>]+href="(\/_astro\/[^"]+\.css)"/g)]
      .map((m) => readFileSync(join(distDir, m[1]), 'utf8'))
      .join('\n');
    assert.ok(uiCss.length > 0, 'nenhum CSS _astro ligado em /ui/');
    assert.match(uiCss, /\.docs-search__panel\{/, 'CSS de /ui/ sem .docs-search__panel (regras presas ao docs.css)');
    assert.match(uiCss, /\.docs-search__kbd\{/, 'CSS de /ui/ sem .docs-search__kbd');
    // Abaixo de 76rem a busca vai para o painel do menu, que começa fechado (data-nav-state, não data-menu: esse é o
    // seletor do dropdown do Tupik UI e encolhia o cabeçalho em /ui/).
    assert.match(uiCss, /@media \(width<=76rem\)\{[\s\S]*?\.site-menu \.docs-search\{[^}]*width:100%/, 'CSS de /ui/ sem a busca no painel do menu até 76rem');
    assert.match(uiCss, /\.site-header\[data-nav-state=closed\] \.site-menu\{display:none\}/, 'painel do menu sem o estado fechado');
    assert.doesNotMatch(uiCss, /\.site-header\[data-menu/, 'o cabeçalho não pode usar data-menu (colide com o dropdown do Tupik UI)');
  });

  test('Task 4: todo CodeBlock tem botão de copiar com aria-label, feedback aria-live e código legível sem JS', () => {
    const html = readDistHtml('docs/quickstart/index.html');
    const figures = html.match(/<figure class="code-block"[^>]*>/g) ?? [];
    assert.ok(figures.length > 0, 'quickstart sem CodeBlock');
    const buttons = html.match(/<button[^>]*data-code-copy[^>]*>/g) ?? [];
    assert.equal(buttons.length, figures.length, 'um botão de copiar por CodeBlock');
    for (const button of buttons) {
      assert.match(button, /aria-label="Copy code"[^>]*data-aria-pt="Copiar código"/, `aria-label do botão de copiar ausente: ${button}`);
      assert.match(button, /\bhidden\b/, 'botão de copiar precisa nascer hidden (sem JS ele fica escondido, nunca inerte)');
    }
    assert.match(html, /class="code-block__copy-done"[^>]*><span lang="en">copied<\/span><span lang="pt-BR">copiado<\/span>/, 'estado "copiado" do botão ausente');
    assert.match(html, /<p class="visually-hidden" role="status" aria-live="polite"[^>]*data-code-copy-status/, 'feedback aria-live do botão de copiar ausente');
    assert.match(html, /<figure class="code-block"[^>]*>[\s\S]*?<pre[^>]*><code[^>]*>/, 'código do CodeBlock não legível sem JS');
    assert.match(html, /navigator\.clipboard\.writeText/, 'script de cópia ausente');
    assert.match(html, /Code copied\./, 'mensagem de sucesso do script de cópia ausente');
    assert.match(html, /delete\s+\w+\.dataset\.state[\s\S]{0,80}?\.textContent=(?:``|''|"")/, 'reset de 2s precisa limpar o texto do status para a cópia repetida ser reanunciada');
  });

  test('Task 4: o índice Pagefind inclui / e /ui/ uma vez por idioma, sem duplicar variantes ?lang=', async () => {
    const entry = JSON.parse(readFileSync(join(distDir, 'pagefind', 'pagefind-entry.json'), 'utf8'));
    assert.equal(entry.languages.en.page_count, guideHtmlPaths.length + uiDocCount + 4, 'contagem do índice en sem as landings');
    assert.equal(entry.languages['pt-br'].page_count, guideHtmlPaths.length + uiDocCount + 4, 'contagem do índice pt-br sem as landings');
    for (const [lang, query, target] of [
      ['en', 'construction', '/framework/'],
      ['en', 'pixel', '/'],
      ['en', 'designed', '/ui/'],
      ['pt-BR', 'construção', '/framework/?lang=pt-BR'],
      ['pt-BR', 'pixel', '/?lang=pt-BR'],
      ['pt-BR', 'desenhadas', '/ui/?lang=pt-BR'],
    ]) {
      const results = await searchIndex(lang, query);
      // No harness Node o Pagefind resolve as URLs contra dist/ (file:…/dist/docs/x/); normaliza para o caminho público.
      const urls = results.map((result) => {
        const i = result.url.indexOf('/dist/');
        if (i < 0) return result.url;
        const p = result.url.slice(i + 6);
        return p === '' || p.startsWith('/') ? p || '/' : `/${p}`;
      });
      assert.equal(urls.filter((url) => url === target).length, 1, `"${query}" (${lang}) deveria achar ${target} exatamente uma vez: ${urls.join(', ')}`);
      assert.equal(new Set(urls).size, urls.length, `URLs duplicadas para "${query}" em ${lang}: ${urls.join(', ')}`);
      const hit = results[urls.indexOf(target)];
      assert.ok(hit?.meta.title, `"${query}" (${lang}) achou ${target} sem título no índice`);
    }
  });
});
