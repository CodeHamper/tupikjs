// @ts-check
/** Eixos: linhas de grade, marcas e rótulos. Funções puras, sem DOM. */
import { el, esc } from './svg.js';
import { at } from '../lib/util.js';

/**
 * @typedef {object} AxesSpec
 * @property {boolean} horizontal barras horizontais: categorias à esquerda, valores embaixo
 * @property {{ x0: number, x1: number, y0: number, y1: number }} plot área de desenho em pixels
 * @property {number[]} ticks valores das marcas
 * @property {string[]} tickLabels texto de cada marca
 * @property {(value: number) => number} scale valor para pixel (no eixo do valor)
 * @property {number[]} positions centro (ou borda) de cada categoria, em pixels
 * @property {string[]} categoryLabels rótulo de cada categoria
 * @property {number} every mostrar um rótulo a cada N categorias
 * @property {boolean} edge primeiro e último rótulos alinhados às bordas (linhas e áreas)
 */

/**
 * @param {AxesSpec} spec
 * @returns {string}
 */
export function renderAxes(spec) {
  const { horizontal, plot, ticks, tickLabels, scale, positions, categoryLabels, every, edge } = spec;
  const { x0, x1, y0, y1 } = plot;
  let grid = '';
  let values = '';
  ticks.forEach((tick, i) => {
    const pos = scale(tick);
    const label = at(tickLabels, i, '');
    if (horizontal) {
      grid += el('line', { class: 'tk-grid', x1: pos, x2: pos, y1: y0, y2: y1 });
      values += el('text', { class: 'tk-tick', x: pos, y: y1 + 18, 'text-anchor': 'middle' }, esc(label));
    } else {
      grid += el('line', { class: 'tk-grid', x1: x0, x2: x1, y1: pos, y2: pos });
      values += el('text', { class: 'tk-tick', x: x0 - 8, y: pos + 4, 'text-anchor': 'end' }, esc(label));
    }
  });
  const baseline = horizontal
    ? el('line', { class: 'tk-axis', x1: x0, x2: x0, y1: y0, y2: y1 })
    : el('line', { class: 'tk-axis', x1: x0, x2: x1, y1: y1, y2: y1 });
  let categories = '';
  const last = positions.length - 1;
  positions.forEach((pos, i) => {
    if (i % every !== 0) return;
    const text = esc(at(categoryLabels, i, ''));
    if (horizontal) {
      categories += el('text', { class: 'tk-label', x: x0 - 8, y: pos + 4, 'text-anchor': 'end' }, text);
      return;
    }
    let anchor = 'middle';
    if (edge && i === 0) anchor = 'start';
    if (edge && i === last) anchor = 'end';
    categories += el('text', { class: 'tk-label', x: pos, y: y1 + 18, 'text-anchor': anchor }, text);
  });
  return grid + baseline + values + categories;
}
