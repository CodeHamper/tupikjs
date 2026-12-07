// @ts-check
// Validação dos blocos e templates: classes existentes, sem cor fixa nem <style>, sem travessão no texto
// visível, referências a id (aria-*, for, href="#") resolvidas e index.json batendo com os arquivos. Usada pelo build e pelos testes.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const PACKAGE_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

/** Travessão e meio-travessão: proibidos no texto público. */
const DASHES = /[–—]/;
/** Cor fixa: hex, rgb(), hsl() ou oklch() dentro de style e de atributos de cor. Texto visível (ex.: #1048) e links não contam. */
const COLOR = /(^|[\s"';:(,])(#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(|oklch\()/;
/** Cores por nome (white, red...): também são cor fixa. Testado depois de tirar var(...) e url(...). */
const NAMED_COLOR = /\b(white|black|red|green|blue|yellow|orange|purple|pink|gray|grey|silver|navy|teal|maroon|olive|lime|aqua|fuchsia|cyan|magenta|brown|gold|indigo|violet)\b/i;
/** Atributos que levam cor; aspas duplas ou simples. */
const ATRIBUTOS_DE_COR = /\s(style|fill|stroke|color|background|stop-color)=(["'])(.*?)\2/gs;
/** Atributos que apontam para ids da mesma página (lista separada por espaço). */
const REFERENCIAS = /\s(aria-controls|aria-labelledby|aria-describedby|aria-owns|for)=(["'])(.*?)\2/gs;
const CATEGORIES = [
  'heroes', 'features', 'bento', 'logos', 'stats', 'pricing', 'testimonials', 'faq', 'cta', 'footers', 'navbars',
  'auth', 'account', 'dashboard', 'settings', 'activity', 'data', 'interactions', 'states',
];
/** CSS próprio do pacote, na ordem em que sai em dist/blocks.css: marketing e peças de aplicativo. */
export const CSS_FILES = ['blocks.css', 'app.css'];

/**
 * Classes que o pacote pode usar: as do @tupik/ui (dist/classes.txt), as dos pacotes de
 * movimento e gráficos, e os padrões de marketing do próprio ui-blocks (src/blocks.css,
 * Task 7). Classe fora dessas fontes é erro citando arquivo e classe (validarHtml).
 * @param {string} root
 * @returns {{ classes: Set<string>, problemas: string[] }}
 */
export function carregarClasses(root = PACKAGE_ROOT) {
  const classes = new Set();
  const problemas = [];
  const core = join(root, '..', 'ui', 'dist', 'classes.txt');
  if (!existsSync(core)) {
    problemas.push('falta packages/ui/dist/classes.txt (rode o build do @tupik/ui)');
  } else {
    for (const linha of readFileSync(core, 'utf8').split('\n')) {
      const c = linha.trim();
      if (c && !c.startsWith('#')) classes.add(c);
    }
  }
  // :not(...) é exclusão e comentário não é seletor: sem isto, exclusões como
  // :not(.is-visible) e menções em comentários fingiriam classes (só a leitura de
  // classes ignora exclusões e comentários; o comportamento fica intocado).
  const semNot = (/** @type {string} */ css) =>
    css
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/url\("data:[^"]*"\)/g, '')
      .replace(/:not\((?:[^()]|\([^()]*\))*\)/g, '');
  for (const css of [join(root, '..', 'ui-motion', 'dist', 'motion.css'), join(root, '..', 'ui-charts', 'dist', 'charts.css')]) {
    if (!existsSync(css)) {
      problemas.push(`falta ${relative(join(root, '..', '..'), css)} (rode o build do pacote)`);
      continue;
    }
    for (const m of semNot(readFileSync(css, 'utf8')).matchAll(/\.([a-zA-Z][\w-]*)/g)) classes.add(m[1] ?? '');
  }
  // Padrões de marketing (herói, preços, rodapé...) e peças de aplicativo (kanban, conversa...): src/*.css deste pacote.
  for (const arquivo of CSS_FILES) {
    const caminho = join(root, 'src', arquivo);
    if (!existsSync(caminho)) {
      problemas.push(`falta packages/ui-blocks/src/${arquivo}`);
      continue;
    }
    for (const m of semNot(readFileSync(caminho, 'utf8')).matchAll(/\.([a-zA-Z][\w-]*)/g)) classes.add(m[1] ?? '');
  }
  return { classes, problemas };
}

/**
 * Valida um HTML isolado. Devolve os problemas encontrados (vazio = ok).
 * @param {string} nome nome do arquivo, para a mensagem
 * @param {string} html
 * @param {Set<string>} classes
 * @returns {string[]}
 */
export function validarHtml(nome, html, classes) {
  const erros = [];
  if (DASHES.test(html)) erros.push(`${nome}: travessão (— ou –) no texto`);
  if (/<style\b/i.test(html)) erros.push(`${nome}: <style> no HTML; o CSS vive no pacote (src/*.css)`);
  const cores = [...html.matchAll(ATRIBUTOS_DE_COR)].some((m) => {
    const valor = m[3] ?? '';
    return COLOR.test(valor) || NAMED_COLOR.test(valor.replace(/(var|url)\([^)]*\)/g, ''));
  });
  if (cores) erros.push(`${nome}: cor fixa (hex, rgb, hsl, oklch ou nome de cor); use tokens var(--tk-*) ou classes`);
  const ids = [...html.matchAll(/\sid=(["'])(.*?)\1/g)].map((m) => m[2] ?? '');
  for (const id of new Set(ids.filter((id, i) => ids.indexOf(id) !== i))) erros.push(`${nome}: id repetido "${id}"`);
  const existe = new Set(ids);
  for (const m of html.matchAll(REFERENCIAS)) {
    for (const alvo of (m[3] ?? '').split(/\s+/).filter(Boolean)) {
      if (!existe.has(alvo)) erros.push(`${nome}: ${m[1]}="${alvo}" sem elemento com esse id`);
    }
  }
  for (const m of html.matchAll(/\shref=(["'])#([^"']+)\1/g)) {
    if (!existe.has(m[2] ?? '')) erros.push(`${nome}: href="#${m[2]}" sem elemento com esse id`);
  }
  // aria-label em div/span sem role não é lido (ARIA 1.2 não nomeia genéricos): dê um role ou use texto .sr-only.
  for (const m of html.matchAll(/<(div|span)\b([^>]*\saria-label=[^>]*)>/g)) {
    if (!/\srole=/.test(m[2] ?? '')) erros.push(`${nome}: aria-label em <${m[1]}> sem role; use role (img, group...) ou texto .sr-only`);
  }
  for (const bruto of html.matchAll(/\sclass=(["'])(.*?)\1/gs)) {
    for (const c of (bruto[2] ?? '').split(/\s+/).filter(Boolean)) {
      if (!classes.has(c)) erros.push(`${nome}: classe inexistente "${c}"`);
    }
  }
  return erros;
}

/**
 * Arquivos .html de uma pasta, recursivo, com caminho relativo à pasta.
 * @param {string} dir
 * @param {string} [base]
 * @returns {string[]}
 */
function listarHtml(dir, base = dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((nome) => {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) return listarHtml(caminho, base);
    return nome.endsWith('.html') ? [relative(base, caminho).split(sep).join('/')] : [];
  });
}

/**
 * Valida o pacote inteiro: templates (EN e pt-BR, em pares), blocos e blocks/index.json.
 * @param {string} [root]
 * @returns {string[]}
 */
export function validarPacote(root = PACKAGE_ROOT) {
  const { classes, problemas } = carregarClasses(root);
  const erros = [...problemas];
  if (erros.length > 0) return erros;

  // Templates: cada página em inglês precisa da versão pt-BR com o mesmo nome.
  const templates = join(root, 'templates');
  const enTpl = listarHtml(templates).filter((f) => !f.startsWith('pt-BR/'));
  const ptTpl = listarHtml(join(templates, 'pt-BR'));
  for (const f of enTpl) {
    if (!ptTpl.includes(f)) erros.push(`templates/pt-BR/${f}: versão em português faltando`);
    const html = readFileSync(join(templates, f), 'utf8');
    if (!/<html lang="en"/.test(html)) erros.push(`templates/${f}: <html lang="en"> faltando`);
    erros.push(...validarHtml(`templates/${f}`, html, classes));
  }
  for (const f of ptTpl) {
    if (!enTpl.includes(f)) erros.push(`templates/pt-BR/${f}: sem versão em inglês correspondente`);
    const html = readFileSync(join(templates, 'pt-BR', f), 'utf8');
    if (!/<html lang="pt-BR"/.test(html)) erros.push(`templates/pt-BR/${f}: <html lang="pt-BR"> faltando`);
    erros.push(...validarHtml(`templates/pt-BR/${f}`, html, classes));
  }

  // Blocos e índice.
  const blocos = join(root, 'blocks');
  const arquivos = listarHtml(blocos);
  /** @type {Array<{ id: string, category: string, title: {en: string, pt: string}, description: {en: string, pt: string}, file: string, height: number }>} */
  let indice = [];
  try {
    indice = JSON.parse(readFileSync(join(blocos, 'index.json'), 'utf8'));
  } catch {
    return [...erros, 'blocks/index.json: não foi possível ler o JSON'];
  }
  const ids = new Set();
  for (const item of indice) {
    const rotulo = `blocks/index.json (${item.id})`;
    if (ids.has(item.id)) erros.push(`${rotulo}: id repetido`);
    ids.add(item.id);
    if (!/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(item.id)) erros.push(`${rotulo}: id fora do kebab-case`);
    if (!CATEGORIES.includes(item.category)) erros.push(`${rotulo}: categoria desconhecida "${item.category}"`);
    if (!item.file.startsWith(`${item.category}/`)) erros.push(`${rotulo}: o arquivo deve estar na pasta ${item.category}/`);
    for (const campo of ['en', 'pt']) {
      // @ts-ignore: campos checados pelo nome
      if (!item.title?.[campo]?.trim()) erros.push(`${rotulo}: título ${campo} vazio`);
      // @ts-ignore
      if (!item.description?.[campo]?.trim()) erros.push(`${rotulo}: descrição ${campo} vazia`);
      // @ts-ignore
      if (DASHES.test(`${item.title?.[campo] ?? ''}${item.description?.[campo] ?? ''}`)) erros.push(`${rotulo}: travessão em ${campo}`);
    }
    if (!Number.isInteger(item.height) || item.height <= 0) erros.push(`${rotulo}: height precisa ser inteiro positivo`);
    if (!arquivos.includes(item.file)) {
      erros.push(`${rotulo}: arquivo ${item.file} não existe`);
      continue;
    }
    erros.push(...validarHtml(`blocks/${item.file}`, readFileSync(join(blocos, item.file), 'utf8'), classes));
  }
  for (const arquivo of arquivos) {
    if (!indice.some((item) => item.file === arquivo)) erros.push(`blocks/${arquivo}: fora do index.json`);
  }
  return erros;
}
