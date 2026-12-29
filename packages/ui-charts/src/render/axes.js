// @ts-check
/** Eixos: linhas de grade, marcas e rótulos. Funções puras, sem DOM. */
import { el, esc } from './svg.js';
import { at } from '../lib/util.js';

/**
 * @typedef {object} AxesSpec
 * @property {boolean} horizontal barras horizontais: categorias à esquerda, valores embaixo
 * @property {{ x0: number, x1: number, y0: number, y1: number }} plot área de desenho em pixels
 * @property {number[]} ticks valores das marcas do eixo primário
 * @property {string[]} tickLabels texto de cada marca do eixo primário
 * @property {(value: number) => number} scale valor para pixel (no eixo do valor primário)
 * @property {boolean} [left] mostrar o eixo primário; padrão true
 * @property {boolean} [right] mostrar o eixo secundário à direita
 * @property {number[]} [rightTicks] valores das marcas do eixo secundário
 * @property {string[]} [rightTickLabels] texto de cada marca do eixo secundário
 * @property {(value: number) => number} [rightScale] valor para pixel no eixo secundário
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
  const showLeft = spec.left !== false;
  const rightTicks = !horizontal && spec.right ? (spec.rightTicks ?? []) : [];
  const rightLabels = spec.rightTickLabels ?? [];
  const rightScale = spec.rightScale;
  const showRight = !horizontal && Boolean(spec.right && rightScale);
  const gridTicks = showLeft ? ticks : showRight ? rightTicks : [];
  const gridScale = showLeft ? scale : showRight && rightScale ? rightScale : scale;
  let grid = '';
  let values = '';
  let rightValues = '';
  let rightTicksMarkup = '';
  gridTicks.forEach((tick) => {
    const pos = gridScale(tick);
    if (horizontal) {
      grid += el('line', { class: 'tk-grid', x1: pos, x2: pos, y1: y0, y2: y1 });
    } else {
      grid += el('line', { class: 'tk-grid', x1: x0, x2: x1, y1: pos, y2: pos });
    }
  });
  if (showLeft) {
    ticks.forEach((tick, i) => {
      const pos = scale(tick);
      const label = at(tickLabels, i, '');
      if (horizontal) {
        values += el('text', { class: 'tk-tick', x: pos, y: y1 + 18, 'text-anchor': 'middle' }, esc(label));
      } else {
        values += el('text', { class: 'tk-tick', x: x0 - 8, y: pos + 4, 'text-anchor': 'end' }, esc(label));
      }
    });
  }
  if (showRight && rightScale) {
    rightTicks.forEach((tick, i) => {
      const pos = rightScale(tick);
      const label = at(rightLabels, i, '');
      rightTicksMarkup += el('line', { class: 'tk-tick-line', x1: x1, x2: x1 + 4, y1: pos, y2: pos });
      rightValues += el('text', { class: 'tk-tick tk-tick-right', x: x1 + 8, y: pos + 4, 'text-anchor': 'start' }, esc(label));
    });
  }
  const baseline = horizontal
    ? el('line', { class: 'tk-axis', x1: x0, x2: x0, y1: y0, y2: y1 })
    : el('line', { class: 'tk-axis', x1: x0, x2: x1, y1: y1, y2: y1 });
  const rightAxis =
    showRight && rightScale
      ? el('line', { class: 'tk-axis tk-axis-right', x1: x1, x2: x1, y1: y0, y2: y1 }) + rightTicksMarkup
      : '';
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
  return grid + baseline + rightAxis + values + rightValues + categories;
}
