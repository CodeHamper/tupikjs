// @ts-check
/** Helpers de marcação SVG: escape, atributos e a raiz do <svg>. Funções puras, sem DOM. */

/** Namespace do SVG (tipado como literal para o DOM devolver elementos SVG). */
export const SVG_NS = /** @type {const} */ ('http://www.w3.org/2000/svg');

/** Largura média de um caractere de 12px. Só serve para não sobrepor rótulos. */
export const CHAR_WIDTH = 6.8;

/** @typedef {string | number | boolean | null | undefined} AttrValue */

/**
 * Escapa texto para conteúdo e atributos. Todo texto vindo dos dados passa por aqui.
 * @param {string} text
 */
export function esc(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Atributos: null, undefined e false saem; true vira atributo booleano.
 * @param {Record<string, AttrValue>} props
 */
export function attrs(props) {
  let out = '';
  for (const [name, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    out += value === true ? ` ${name}` : ` ${name}="${esc(String(value))}"`;
  }
  return out;
}

/**
 * Elemento SVG. Sem conteúdo vira tag vazia (autofechada).
 * @param {string} name
 * @param {Record<string, AttrValue>} props
 * @param {string} [inner]
 */
export function el(name, props, inner) {
  const open = attrs(props);
  return inner === undefined ? `<${name}${open}/>` : `<${name}${open}>${inner}</${name}>`;
}

/**
 * Largura aproximada de um texto de 12px, em pixels.
 * @param {string} text
 */
export function estimateWidth(text) {
  return text.length * CHAR_WIDTH;
}

/**
 * Classe de cor da série (ciclo de 8 cores de --tk-chart-1 a --tk-chart-8).
 * @param {number} index
 */
export function seriesClass(index) {
  return `tk-c${index % 8}`;
}

/**
 * Raiz do <svg> com viewBox igual ao tamanho em pixels (texto nítido em qualquer largura).
 * @param {{ width: number, height: number, className: string, defs: string, body: string }} parts
 */
export function svgRoot({ width, height, className, defs, body }) {
  const open = attrs({ class: className, viewBox: `0 0 ${width} ${height}`, width, height });
  return `<svg${open}>${defs ? `<defs>${defs}</defs>` : ''}${body}</svg>`;
}
