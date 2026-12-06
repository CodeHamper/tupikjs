// Testes da seção /ui (Tupik UI) sobre o site gerado: rode `pnpm --filter @tupik/docs build` antes.
//   node --test apps/docs/test/ui.test.mjs
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const docsDir = fileURLToPath(new URL('..', import.meta.url));
const distDir = join(docsDir, 'dist');
const uiDir = join(distDir, 'ui');
const read = (path) => readFileSync(join(distDir, path), 'utf8');

/** Todos os HTML de um diretório, recursivo. */
function htmlFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return htmlFiles(path);
    return entry.name.endsWith('.html') ? [path] : [];
  });
}

/** Slugs das páginas de doc geradas (cada uma tem /ui/docs/<slug>/index.html). */
const slugs = readdirSync(join(uiDir, 'docs'), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();

/** Classes válidas: as do framework e dos pacotes opcionais, mais as da casca do site. */
function validClasses() {
  const valid = new Set(
    read('ui/assets/classes.txt')
      .split('\n')
      .filter((line) => line && !line.startsWith('#')),
  );
  const cssSources = [
    read('ui/assets/blocks.css'),
    read('ui/assets/motion.css'),
    read('ui/assets/charts.css'),
    ...readdirSync(join(distDir, '_astro'))
      .filter((name) => name.endsWith('.css'))
      .map((name) => read(`_astro/${name}`)),
  ];
  // O shell único (shell.css) usa BEM (site-header__inner); o extrator precisa aceitar __ e --.
  for (const css of cssSources) for (const match of css.matchAll(/\.([a-z][a-z0-9_-]*)/g)) valid.add(match[1]);
  // Marcadores sem estilo próprio, usados por scripts ou como gancho de teste no shell
  // (brand__word é o gancho do wordmark; site-footer__origin-note só agrupa a nota de origem).
  for (const name of ['group', 'is-visible', 'mascot', 'mascot--sm', 'mascot--lg', 'ui-site', 'doc-article', 'brand__word', 'site-footer__origin-note']) valid.add(name);
  return valid;
}

/** HTML visível: sem <pre>, <script>, <style> e sem o código escapado dos exemplos. */
const visible = (html) => html.replace(/<pre[\s\S]*?<\/pre>/g, '').replace(/<(script|style)[\s\S]*?<\/\1>/g, '');

test('a seção /ui tem home, páginas de doc e os arquivos para agentes', () => {
  assert.ok(existsSync(join(uiDir, 'index.html')), 'falta /ui/');
  assert.ok(slugs.length >= 10, `poucas páginas de doc: ${slugs.join(', ')}`);
  for (const file of ['llms.txt', 'llms-full.txt', 'AGENTS.md', 'assets/ui.css', 'assets/blocks.css', 'assets/ui.js', 'assets/classes.txt']) {
    assert.ok(existsSync(join(uiDir, file)), `falta /ui/${file}`);
  }
});

test('cada página de doc existe em inglês e português, com .md nos dois idiomas', () => {
  const llms = read('ui/llms.txt');
  for (const slug of slugs) {
    const html = read(`ui/docs/${slug}/index.html`);
    assert.match(html, /<h1[^>]*>[\s\S]*?lang="en"[\s\S]*?lang="pt-BR"/, `${slug}: título sem os dois idiomas`);
    assert.ok(existsSync(join(uiDir, 'docs', `${slug}.md`)), `${slug}: falta .md`);
    assert.ok(existsSync(join(uiDir, 'docs', `${slug}.pt-BR.md`)), `${slug}: falta .pt-BR.md`);
    assert.ok(llms.includes(`/ui/docs/${slug}.md`), `${slug}: fora do llms.txt`);
  }
});

test('nenhum travessão em texto visível nem cor fixa em style', () => {
  for (const file of htmlFiles(uiDir)) {
    const html = visible(readFileSync(file, 'utf8'));
    const text = html.replace(/<[^>]+>/g, ' ');
    assert.doesNotMatch(text, /[—–]/, `${file}: travessão em texto visível`);
    for (const match of html.matchAll(/style="([^"]*)"/g)) {
      assert.doesNotMatch(match[1], /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i, `${file}: cor fixa em style="${match[1]}"`);
    }
  }
});

test('só classes que existem no Tupik UI, nos pacotes ou na casca do site', () => {
  const valid = validClasses();
  const problems = [];
  for (const file of htmlFiles(uiDir)) {
    const html = visible(readFileSync(file, 'utf8'));
    for (const match of html.matchAll(/class="([^"]*)"/g)) {
      for (const name of match[1].split(/\s+/).filter(Boolean)) {
        if (!valid.has(name) && !name.startsWith('astro-')) problems.push(`${file.slice(distDir.length)}: ${name}`);
      }
    }
  }
  assert.deepEqual([...new Set(problems)], []);
});

test('links internos da seção /ui apontam para arquivos gerados', () => {
  const broken = [];
  for (const file of htmlFiles(uiDir)) {
    for (const match of readFileSync(file, 'utf8').matchAll(/(?:href|src)="(\/ui\/[^"#?]*)/g)) {
      const target = join(distDir, match[1]);
      const ok = existsSync(target) || existsSync(join(target, 'index.html'));
      if (!ok) broken.push(`${file.slice(distDir.length)} → ${match[1]}`);
    }
  }
  assert.deepEqual([...new Set(broken)], []);
});

test('shell único: /ui e suas docs usam site-header/site-footer com idioma e tema idênticos aos da home', () => {
  const stripCid = (s) => s.replace(/data-astro-cid[^=\s]*(\s*=\s*"[^"]*")?/g, '').replace(/\s+/g, ' ');
  const langOf = (h) => stripCid(h.match(/<div[^>]*class="lang-switch"[\s\S]*?<\/div>/)?.[0] ?? '');
  const homeHeader = read('index.html').match(/<header[^>]*class="site-header"[\s\S]*?<\/header>/)?.[0] ?? '';
  const pages = ['ui/index.html', ...slugs.map((s) => `ui/docs/${s}/index.html`)];
  for (const page of pages) {
    const html = read(page);
    const header = html.match(/<header[^>]*class="site-header"[\s\S]*?<\/header>/)?.[0] ?? '';
    assert.ok(header, `${page}: site-header ausente`);
    assert.match(html, /<footer[^>]*class="site-footer"/, `${page}: site-footer ausente`);
    assert.equal(langOf(header), langOf(homeHeader), `${page}: seletor de idioma divergente do shell`);
    assert.match(header, /<button[^>]+data-theme-toggle/, `${page}: toggle de tema ausente`);
    assert.match(header, /docs-search-input/, `${page}: busca global (Task 4) ausente do showcase`);
  }
});

test('o CSS servido define as duas fontes e o texto só para leitor de tela uma única vez', () => {
  const astroDir = join(distDir, '_astro');
  const css = readdirSync(astroDir)
    .filter((name) => name.endsWith('.css'))
    .map((name) => readFileSync(join(astroDir, name), 'utf8'))
    .join('\n');
  assert.equal((css.match(/@font-face/g) ?? []).length, 2, '@font-face duplicado no CSS servido');
  assert.equal((css.match(/\.visually-hidden\{/g) ?? []).length, 1, '.visually-hidden duplicado no CSS servido');
});

// Palco (Task 8): cada demonstração inline ou em iframe tem palco com tema/marca locais;
// o toggle global do cabeçalho continua único (o palco não usa data-theme-toggle).
test('palco: página de componente e de blocos têm palco com controles locais de tema e marca', () => {
  for (const page of ['ui/docs/buttons/index.html', 'ui/docs/blocks/index.html']) {
    const html = read(page);
    const stages = [...html.matchAll(/<div[^>]*class="[^"]*\bdemo-stage\b[^"]*"[^>]*>/g)].map(([tag]) => tag);
    assert.ok(stages.length >= 1, `${page}: nenhum palco .demo-stage`);
    for (const tag of stages) {
      assert.match(tag, /data-theme="(light|dark)"/, `${page}: ${tag} sem data-theme`);
      assert.match(tag, /data-brand="[a-z]+"/, `${page}: ${tag} sem data-brand`);
    }
    const toggles = html.match(/data-stage-theme-toggle/g)?.length ?? 0;
    const brandControls = html.match(/data-stage-brand[\s>]/g)?.length ?? 0;
    assert.ok(toggles >= stages.length, `${page}: ${toggles} toggles de palco para ${stages.length} palcos`);
    assert.ok(brandControls >= stages.length, `${page}: ${brandControls} controles de marca para ${stages.length} palcos`);
    assert.equal(
      (html.match(/<button[^>]+data-theme-toggle[\s>]/g) ?? []).length,
      1,
      `${page}: toggle global de tema duplicado ou palco reaproveitando data-theme-toggle`,
    );
  }
});

// <option> não respeita o span de idioma do T: o texto concatenava EN+PT ("SignalSinal") no botão
// fechado, no popup e no leitor de tela. O option carrega data-en/data-pt e o site.js põe o texto
// do idioma corrente (na abertura e quando data-lang troca).
test('palco: rótulos das opções de marca não concatenam EN+PT', () => {
  const expected = {
    signal: ['Signal', 'Sinal'],
    violet: ['Violet', 'Violeta'],
    emerald: ['Emerald', 'Esmeralda'],
    rose: ['Rose', 'Rosa'],
    ember: ['Ember', 'Brasa'],
    graphite: ['Graphite', 'Grafite'],
  };
  for (const page of ['ui/docs/buttons/index.html', 'ui/docs/blocks/index.html']) {
    const html = read(page);
    const selects = [...html.matchAll(/<select[^>]*data-stage-brand[\s\S]*?<\/select>/g)].map(([s]) => s);
    assert.ok(selects.length >= 1, `${page}: nenhum select de marca do palco`);
    for (const select of selects) {
      const options = [...select.matchAll(/<option[^>]*value="([a-z]+)"([^>]*)>([\s\S]*?)<\/option>/g)];
      assert.equal(options.length, 6, `${page}: select de palco com ${options.length} opções`);
      for (const [, value, attrs, inner] of options) {
        assert.ok(expected[value], `${page}: marca inesperada ${value}`);
        assert.doesNotMatch(inner, /<span/, `${page}: option ${value} com span de idioma (o texto concatena)`);
        assert.ok(attrs.includes(`data-en="${expected[value][0]}"`), `${page}: option ${value} sem data-en=${expected[value][0]}`);
        assert.ok(attrs.includes(`data-pt="${expected[value][1]}"`), `${page}: option ${value} sem data-pt=${expected[value][1]}`);
        assert.equal(inner.replace(/<[^>]+>/g, '').trim(), expected[value][0], `${page}: texto inicial de ${value} não é o nome EN puro`);
      }
    }
  }
  const siteJs = read('ui/site.js');
  assert.match(siteJs, /\[data-stage-brand\] option/, 'site.js não sincroniza os rótulos das opções de marca');
  assert.match(siteJs, /dataset\.en/, 'site.js não lê data-en/data-pt das opções');
});

// Chips de marca da home (/ui): só o ponto de cor, sem texto visível; o nome fica no
// aria-label (EN + data-aria-pt) e no title, e o estado ativo usa aria-pressed + anel.
test('home: chips de marca são só o ponto, com nome acessível e estado ativo por anel', () => {
  const html = read('ui/index.html');
  const chips = [...html.matchAll(/<button[^>]*data-brand-set="([a-z]+)"([^>]*)>([\s\S]*?)<\/button>/g)];
  assert.equal(chips.length, 6, `esperados 6 chips de marca, vieram ${chips.length}`);
  const expected = { signal: ['Signal', 'Sinal'], violet: ['Violet', 'Violeta'], emerald: ['Emerald', 'Esmeralda'], rose: ['Rose', 'Rosa'], ember: ['Ember', 'Brasa'], graphite: ['Graphite', 'Grafite'] };
  for (const [, id, attrs, inner] of chips) {
    assert.ok(expected[id], `chip inesperado ${id}`);
    assert.ok(attrs.includes(`aria-label="${expected[id][0]}"`), `chip ${id} sem aria-label EN`);
    assert.ok(attrs.includes(`data-aria-en="${expected[id][0]}"`), `chip ${id} sem data-aria-en`);
    assert.ok(attrs.includes(`data-aria-pt="${expected[id][1]}"`), `chip ${id} sem data-aria-pt`);
    assert.ok(attrs.includes(`title="${expected[id][0]}"`), `chip ${id} sem title`);
    assert.ok(attrs.includes(`data-title-en="${expected[id][0]}"`), `chip ${id} sem data-title-en`);
    assert.ok(attrs.includes(`data-title-pt="${expected[id][1]}"`), `chip ${id} sem data-title-pt (tooltip PT)`);
    assert.match(inner, /ui-home-brand-dot/, `chip ${id} sem o ponto de cor`);
    assert.equal(inner.replace(/<[^>]+>/g, '').trim(), '', `chip ${id} com texto visível`);
    assert.equal(attrs.includes('aria-pressed="true"'), id === 'signal', `chip ${id} com aria-pressed inesperado`);
  }
  const astroDir = join(distDir, '_astro');
  const css = readdirSync(astroDir).filter((name) => name.endsWith('.css')).map((name) => readFileSync(join(astroDir, name), 'utf8')).join('\n');
  assert.match(css, /\.ui-home-brand-chip\[aria-pressed=(?:'true'|true)\]\{[^}]*box-shadow:/, 'chip ativo sem anel (box-shadow)');
  assert.match(css, /\.ui-home-brand-chip:focus-visible\{[^}]*outline:/, 'chip sem foco visível');
});

// O select de marca do palco tem de produzir efeito visível: handler grava
// data-brand no palco (e no frame) e sincroniza --tk-stage-primary a partir do
// --tk-primary computado; a barra/filete do palco consomem essa variável.
test('palco: troca de marca sincroniza o acento --tk-stage-primary na moldura', () => {
  const siteJs = read('ui/site.js');
  assert.match(siteJs, /stage\.dataset\.brand = select\.value/, 'handler de marca não grava data-brand no palco');
  assert.match(siteJs, /--tk-stage-primary/, 'site.js não sincroniza --tk-stage-primary');
  assert.match(siteJs, /getComputedStyle\(stage\)\.getPropertyValue\('--tk-primary'\)/, 'acento não vem do --tk-primary computado do palco');
  // A fiação tem de existir nos três pontos: inicialização, toggle de tema e troca de marca.
  assert.ok((siteJs.match(/syncStageAccent\(stage\)/g) ?? []).length >= 3, 'site.js deve chamar syncStageAccent(stage) ao menos 3 vezes (init, tema, marca)');
  const astroDir = join(distDir, '_astro');
  const css = readdirSync(astroDir).filter((name) => name.endsWith('.css')).map((name) => readFileSync(join(astroDir, name), 'utf8')).join('\n');
  // Faixa visível: borda superior do palco (o inset shadow antigo ficava sob os filhos opacos).
  assert.match(css, /\.demo-stage\{[^}]*border-top:2px solid var\(--tk-stage-primary/, 'palco sem faixa border-top da marca');
  assert.doesNotMatch(css, /\.demo-stage\{[^}]*box-shadow:inset/, 'palco não deve voltar ao inset shadow invisível');
  assert.match(css, /\.demo-toolbar \.select\{[^}]*--tk-stage-primary/, 'select da barra não usa o acento do palco');
  // A barra acompanha o tema do palco vizinho (claro e escuro), não o da página;
  // --tk-surface-2 (hover do ghost) é o valor gerado do tema do palco.
  assert.match(css, /\.demo:has\(>\.demo-stage\[data-theme=(?:'light'|light)\]\)>\.demo-toolbar\{[^}]*--tk-surface-2:var\(--tk-neutral-100\)/, 'barra clara sem --tk-surface-2 gerado');
  assert.match(css, /\.demo:has\(>\.demo-stage\[data-theme=(?:'dark'|dark)\]\)>\.demo-toolbar\{[^}]*--tk-surface-2:oklch\(\.?235 \.?032 var\(--tk-neutral-h\)\)/, 'barra escura sem --tk-surface-2 gerado');
  // O painel de código do site segue o tema da página, fora do conteúdo de palco.
  assert.match(css, /\.code-block:not\(\.demo-stage \.code-block\)[^{]*\{[^}]*background:var\(--tk-canvas\)/, 'code-block do site não segue o canvas da página');
  assert.match(css, /\.code-block-header\{[^}]*border-bottom:1px solid var\(--tk-border\)/, 'cabeçalho do code-block sem divisor');
  // O rótulo da casca de docs é escopado; demos de sidebar no palco não herdam o override.
  assert.match(css, /\.doc-sidebar \.sidebar-label[^{]*\{[^}]*color:var\(--tk-fg-muted\)/, 'rótulo da casca sem escopo/fg-muted');
  // Scrollbar lateral fina nos dois temas (sem laje cinzenta).
  assert.match(css, /\.doc-sidebar::-webkit-scrollbar[^{]*\{[^}]*width:6px/, 'scrollbar do menu lateral /ui sem 6px webkit');
});

// O script interno do iframe segue o tema global via `storage` e apagaria o tema local do
// palco; o site.js reaplica syncFrame a todos os stages nesse evento (só para tupik-theme).
test('palco: evento storage de tema reaplica syncFrame a todos os palcos', () => {
  const siteJs = read('ui/site.js');
  assert.match(
    siteJs,
    /addEventListener\('storage',\s*\(e\) => \{\s*if \(e\.key !== null && e\.key !== 'tupik-theme'\) return;\s*for \(const stage of document\.querySelectorAll\('\.demo-stage'\)\) syncFrame\(stage\);/,
    'site.js não reaplica o palco nos stages ao evento storage de tema',
  );
});

// Fonte única (Task 8): ui-blocks é a fonte dos blocos/templates. Árvores versionadas varridas,
// sem exclusões: apps/docs/src inteiro (inclusive src/data/ui, onde as galerias leem o pacote via
// fs ou só referenciam nomes de arquivo; nenhum arquivo ali contém trecho de bloco hoje, então
// não há allowlist), apps/docs/scripts e apps/docs/test: nenhum arquivo .html e nenhum trecho
// inicial (240 caracteres normalizados) de bloco/template do ui-blocks colado. Em
// apps/docs/public, nenhum .html fora das pastas geradas pelo copy-ui (public/ui/blocks,
// public/ui/templates, public/ui/assets).
test('fonte única: nenhuma cópia de HTML de bloco fora de ui-blocks e do public/ui gerado', () => {
  const repoRoot = join(docsDir, '..', '..');
  const filesUnder = (dir, exclude = []) =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) return exclude.includes(path) ? [] : filesUnder(path, exclude);
      return [path];
    });
  const generatedUi = ['blocks', 'templates', 'assets'].map((name) => join(docsDir, 'public/ui', name));
  const textTrees = [
    ...filesUnder(join(docsDir, 'src')),
    ...filesUnder(join(docsDir, 'scripts')),
    ...filesUnder(join(docsDir, 'test')),
  ].filter((file) => !/\.(woff2|png|jpe?g|ico)$/.test(file));
  // Cobertura fixada: sentinelas de src/data/ui precisam estar na varredura (extensão e trecho).
  // Se um dia um arquivo dali precisar de exceção, esta asserção falha e obriga a allowlist explícita.
  for (const rel of ['src/data/ui/index.ts', 'src/data/ui/pages/blocks.ts']) {
    assert.ok(textTrees.includes(join(docsDir, rel)), `guarda de fonte única sem cobertura em ${rel}`);
  }
  assert.deepEqual(
    textTrees.filter((file) => file.endsWith('.html')),
    [],
    'arquivo .html versionado fora de ui-blocks',
  );
  assert.deepEqual(
    filesUnder(join(docsDir, 'public'), generatedUi).filter((file) => file.endsWith('.html')),
    [],
    '.html em public/ fora do public/ui gerado pelo copy-ui',
  );
  const norm = (s) => s.replace(/\s+/g, ' ').trim();
  const chunks = [...filesUnder(join(repoRoot, 'packages/ui-blocks/blocks')), ...filesUnder(join(repoRoot, 'packages/ui-blocks/templates'))]
    .filter((file) => file.endsWith('.html'))
    .map((file) => norm(readFileSync(file, 'utf8')).slice(0, 240))
    .filter((chunk) => chunk.length === 240);
  assert.ok(chunks.length >= 30, `poucos blocos/templates do ui-blocks para vigiar: ${chunks.length}`);
  const pasted = [];
  for (const file of textTrees) {
    const body = norm(readFileSync(file, 'utf8'));
    if (chunks.some((chunk) => body.includes(chunk))) pasted.push(file.slice(repoRoot.length));
  }
  assert.deepEqual(pasted, [], 'trecho de bloco/template do ui-blocks colado fora da fonte única');
});

// O palco claro precisa dos tokens light: [data-theme="dark"] [data-brand] (0,2,0) venceria o
// palco claro com marca no tema escuro da página. ui-site.css reaplica os tokens light gerados
// (fonte: themes.light do ui.config.mjs); este teste impede os dois de divergirem em silêncio.
test('palco claro: tema local do palco reproduz os tokens light do tokens.css gerado', () => {
  const tokens = read('ui/assets/tokens.css');
  const light = tokens.match(/\[data-theme="light"\], \[data-brand\] \{([\s\S]*?)\}/)?.[1] ?? '';
  const vars = [...light.matchAll(/--tk-([a-z0-9-]+):\s*([^;]+);/g)].map(([, name, value]) => `--tk-${name}:${value.replace(/\s+/g, '')}`);
  assert.equal(vars.length, 33, `tokens light no tokens.css: ${vars.length} (esperado 33; ajustou o tema? espelhe no palco)`);
  const css = readFileSync(join(docsDir, 'src/styles/ui-site.css'), 'utf8').replace(/\s+/g, '').replace(/'/g, '"');
  // Os dois seletores completos, nesta ordem, abrindo o mesmo bloco; os 33 tokens só valem dentro dele.
  const stageSelector = '.demo-stage[data-theme="light"],.demo-stage[data-theme="light"][data-brand]{';
  const start = css.indexOf(stageSelector);
  assert.ok(start >= 0, 'seletores do palco claro ausentes ou alterados em ui-site.css');
  const block = css.slice(start, css.indexOf('}', start));
  assert.deepEqual(vars.filter((v) => !block.includes(v)), [], 'tokens light do palco divergem do ui.config.mjs');
});

// suffixIds (versão PT dos exemplos): ids, referências e url(#id) ganham -pt; links para fora do exemplo ficam iguais.
test('suffixIds cobre id, href, xlink:href e url(#id) sem tocar em texto ou links externos', async () => {
  const { suffixIds } = await import('../src/lib/ui-markdown.ts');
  const out = suffixIds(
    '<svg><defs><linearGradient id="g"></linearGradient></defs>' +
      '<rect fill="url(#g)" style="clip-path: url(\'#g\')"></rect>' +
      '<symbol id="icon"></symbol><use xlink:href="#icon"></use><a href="#top">t</a><a href="#section">s</a><a href="https://x.test/#a">x</a>' +
      '<label for="campo">Campo</label><p id="top"></p></svg>',
  );
  assert.ok(out.includes('<linearGradient id="g-pt">'));
  assert.ok(out.includes('fill="url(#g-pt)"'));
  assert.ok(out.includes("clip-path: url('#g-pt')"));
  assert.ok(out.includes('xlink:href="#icon-pt"'));
  assert.ok(out.includes('href="#top-pt"'));
  assert.ok(out.includes('href="https://x.test/#a"'), 'link externo não muda');
  assert.ok(out.includes('href="#section"'), 'âncora para uma seção da página, fora do exemplo, não muda');
  assert.ok(out.includes('for="campo-pt"'));
});
