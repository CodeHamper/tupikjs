// @ts-check
// Gera dist/ a partir de src/icons.mjs: sprite (<symbol>), um SVG por ícone e o índice JSON.
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { icons } from '../src/icons.mjs';

/** @typedef {import('../src/icons.mjs').IconDef} IconDef */

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

/** Elementos permitidos na marcação dos ícones (formas de traço, sem texto nem imagens). */
const FORMAS = new Set(['path', 'circle', 'rect', 'line', 'polyline', 'polygon', 'ellipse']);

/**
 * Atributos permitidos: só geometria. Fica de fora tudo que executa código ou busca recurso
 * externo (on*, style, href, filter, mask, clip-path e qualquer url()).
 */
const ATRIBUTOS = new Set(['d', 'cx', 'cy', 'r', 'rx', 'ry', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'width', 'height', 'points', 'pathLength']);

/** Um elemento de forma bem formado e autofechado, com atributos entre aspas duplas. */
const ELEMENTO = /<[a-z]+(\s+[a-zA-Z][a-zA-Z0-9]*="[^"<>]*")*\s*\/>/g;

/**
 * O que sobra da marcação fora dos elementos bem formados, na ordem original. Uma só passada da esquerda para a
 * direita: os trechos entre os elementos são concatenados e nada é removido de novo depois. Serve só para conferir
 * que a sobra é espaço em branco (e citar o trecho no erro); o texto nunca é gravado.
 * @param {string} marcacao
 * @returns {string}
 */
export function foraDosElementos(marcacao) {
  let sobra = '';
  let fim = 0;
  for (const elemento of marcacao.matchAll(ELEMENTO)) {
    sobra += marcacao.slice(fim, elemento.index);
    fim = elemento.index + elemento[0].length;
  }
  return sobra + marcacao.slice(fim);
}

/**
 * Valida a marcação de um ícone. Devolve a lista de problemas (vazia = ok).
 * @param {IconDef} icon
 * @returns {string[]}
 */
export function validarIcone(icon) {
  const erros = [];
  if (!/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(icon.name)) erros.push(`${icon.name}: nome fora do kebab-case`);
  if (icon.path.trim() === '') erros.push(`${icon.name}: sem caminhos`);
  if (/#[0-9a-f]{3,8}\b|rgb\(|hsl\(/i.test(icon.path)) erros.push(`${icon.name}: cor fixa no ícone (use currentColor pela classe .icon)`);
  if (/\b(stroke|fill)=/.test(icon.path)) erros.push(`${icon.name}: traço ou preenchimento no conteúdo (vem da classe .icon)`);
  const tags = icon.path.match(/<\/?[a-zA-Z][^>]*>/g) ?? [];
  for (const tag of tags) {
    if (tag.startsWith('</')) {
      erros.push(`${icon.name}: tag de fechamento inesperada ${tag}`);
      continue;
    }
    const nome = /^<([a-zA-Z]+)/.exec(tag)?.[1] ?? '';
    if (!FORMAS.has(nome)) erros.push(`${icon.name}: elemento não permitido <${nome}>`);
    if (!/\/>$/.test(tag)) erros.push(`${icon.name}: elemento sem fechamento ${tag}`);
  }
  for (const [, atributo] of icon.path.matchAll(/\s([^\s=<>"]+)=/g)) {
    if (!ATRIBUTOS.has(atributo ?? '')) erros.push(`${icon.name}: atributo não permitido ${atributo}`);
  }
  const semAtrib = foraDosElementos(icon.path);
  if (semAtrib.trim() !== '') erros.push(`${icon.name}: marcação inválida perto de "${semAtrib.trim().slice(0, 40)}"`);
  return erros;
}

/**
 * Conteúdo de um <symbol> do sprite. Sem traço nem cor: a classe .icon do @tupik/ui define ambos.
 * @param {IconDef} icon
 */
export const simbolo = (icon) => `  <symbol id="i-${icon.name}" viewBox="0 0 24 24">${icon.path}</symbol>`;

/**
 * SVG avulso: funciona sem CSS (traço e cor atuais por atributo).
 * @param {IconDef} icon
 */
export const svgAvulso = (icon) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${icon.path}</svg>\n`;

/** @param {readonly IconDef[]} lista */
export const sprite = (lista) =>
  `<svg xmlns="http://www.w3.org/2000/svg" style="display:none">\n${lista.map(simbolo).join('\n')}\n</svg>\n`;

/** @param {readonly IconDef[]} lista */
export const indice = (lista) =>
  JSON.stringify(
    lista.map(({ name, category, tags, path }) => ({ name, category, tags, path })),
    null,
    2,
  ) + '\n';

/** Roda o build só quando o arquivo é executado direto (o teste importa estas funções). */
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const erros = icons.flatMap(validarIcone);
  const nomes = new Set();
  for (const icon of icons) {
    if (nomes.has(icon.name)) erros.push(`${icon.name}: nome repetido`);
    nomes.add(icon.name);
  }
  if (erros.length > 0) {
    console.error(`ui-icons: ${erros.length} problema(s):\n  ${erros.join('\n  ')}`);
    process.exit(1);
  }
  const dist = join(root, 'dist');
  const svgDir = join(dist, 'svg');
  if (existsSync(svgDir)) rmSync(svgDir, { recursive: true, force: true });
  mkdirSync(svgDir, { recursive: true });
  writeFileSync(join(dist, 'sprite.svg'), sprite(icons));
  writeFileSync(join(dist, 'icons.json'), indice(icons));
  for (const icon of icons) writeFileSync(join(svgDir, `${icon.name}.svg`), svgAvulso(icon));
  console.log(`ui-icons: ${icons.length} ícones em dist/ (sprite, icons.json, svg/)`);
}
