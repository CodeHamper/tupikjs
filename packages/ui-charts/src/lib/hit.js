// @ts-check
/** Qual ponto ou fatia está sob o ponteiro. Funções puras, sem DOM. */
import { nearestIndex } from './scale.js';
import { TAU } from './util.js';

/** @typedef {import('./types.js').Geometry} Geometry */
/** @typedef {import('./types.js').RadialGeometry} RadialGeometry */

/**
 * Índice da fatia sob (x, y) no viewBox, ou -1.
 * @param {RadialGeometry} geometry
 * @param {number} x
 * @param {number} y
 */
export function sliceAt(geometry, x, y) {
  const dx = x - geometry.cx;
  const dy = y - geometry.cy;
  const radius = Math.hypot(dx, dy);
  if (radius < geometry.inner || radius > geometry.outer) return -1;
  const angle = Math.atan2(dy, dx);
  for (const slice of geometry.slices) {
    const relative = (((angle - slice.a0) % TAU) + TAU) % TAU;
    if (relative <= slice.a1 - slice.a0) return slice.index;
  }
  return -1;
}

/**
 * Índice sob o ponteiro: cartesiano pela coordenada do eixo; radial pela fatia.
 * @param {Geometry} geometry
 * @param {number} x
 * @param {number} y
 */
export function indexAt(geometry, x, y) {
  if (geometry.kind === 'cartesian') return nearestIndex(geometry.positions, geometry.axis === 'x' ? x : y);
  return sliceAt(geometry, x, y);
}

/**
 * Índices navegáveis pelo teclado, na ordem de exibição.
 * @param {Geometry} geometry
 * @returns {number[]}
 */
export function indicesOf(geometry) {
  if (geometry.kind === 'cartesian') return geometry.positions.map((_, i) => i);
  return geometry.slices.map((slice) => slice.index);
}
