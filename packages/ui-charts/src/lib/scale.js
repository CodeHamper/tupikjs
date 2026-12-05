// @ts-check
/** Escalas lineares, marcas "redondas" e posições de categorias. Funções puras, sem DOM. */
import { at } from './util.js';

/** @typedef {{ min: number, max: number, step: number, ticks: number[] }} Ticks */

/**
 * Passo "bonito" (1, 2, 5 x 10^n). round=true escolhe um passo; false escolhe o intervalo total.
 * @param {number} range
 * @param {boolean} round
 */
function niceNumber(range, round) {
  const exponent = Math.floor(Math.log10(range));
  const fraction = range / 10 ** exponent;
  let nice;
  if (round) nice = fraction < 1.5 ? 1 : fraction < 3 ? 2 : fraction < 7 ? 5 : 10;
  else nice = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 5 ? 5 : 10;
  return nice * 10 ** exponent;
}

/**
 * Marcas de eixo com passo redondo que cobrem [min, max] por inteiro (algoritmo de Heckbert).
 * Intervalo vazio ou sem números vira [0, 1]; min === max ganha uma folga.
 * @param {number} min
 * @param {number} max
 * @param {number} [count] marcas desejadas (aproximado)
 * @returns {Ticks}
 */
export function niceTicks(min, max, count = 5) {
  let lo = Math.min(min, max);
  let hi = Math.max(min, max);
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) {
    lo = 0;
    hi = 1;
  }
  if (lo === hi) {
    const pad = lo === 0 ? 1 : Math.abs(lo) * 0.1;
    lo -= pad;
    hi += pad;
  }
  const step = niceNumber(niceNumber(hi - lo, false) / Math.max(1, count - 1), true);
  const first = Math.floor(lo / step + 1e-9);
  const last = Math.ceil(hi / step - 1e-9);
  /** @type {number[]} */
  const ticks = [];
  for (let k = first; k <= last; k++) ticks.push(Number((k * step).toPrecision(12)));
  return { min: at(ticks, 0, 0), max: at(ticks, ticks.length - 1, 1), step, ticks };
}

/**
 * Intervalo dos dados, ignorando null. Barras e áreas incluem o zero (partem da base).
 * @param {readonly (number | null | undefined)[]} values
 * @param {boolean} includeZero
 * @returns {[number, number]}
 */
export function domainOf(values, includeZero) {
  let lo = Infinity;
  let hi = -Infinity;
  for (const v of values) {
    if (v === null || v === undefined || !Number.isFinite(v)) continue;
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  if (lo === Infinity) return [0, 1];
  if (includeZero) {
    lo = Math.min(lo, 0);
    hi = Math.max(hi, 0);
  }
  return [lo, hi];
}

/**
 * Escala linear: valor do domínio para posição no intervalo de pixels (r0 pode ser maior que r1: eixo Y invertido).
 * @param {[number, number]} domain
 * @param {[number, number]} range
 * @returns {(value: number) => number}
 */
export function linearScale([d0, d1], [r0, r1]) {
  const span = d1 - d0;
  return (value) => (span === 0 ? (r0 + r1) / 2 : r0 + ((value - d0) / span) * (r1 - r0));
}

/**
 * Posições de n categorias entre start e end.
 * 'center': centro de cada faixa (barras). 'edge': primeiro e último nos extremos (linhas e áreas).
 * @param {number} count
 * @param {number} start
 * @param {number} end
 * @param {'center' | 'edge'} mode
 * @returns {number[]}
 */
export function categoryPositions(count, start, end, mode) {
  /** @type {number[]} */
  const out = [];
  for (let i = 0; i < count; i++) {
    if (mode === 'center') {
      const band = (end - start) / Math.max(1, count);
      out.push(start + (i + 0.5) * band);
    } else {
      out.push(count <= 1 ? (start + end) / 2 : start + (i * (end - start)) / (count - 1));
    }
  }
  return out;
}

/**
 * Índice da posição mais próxima do valor; -1 sem posições.
 * @param {readonly number[]} positions
 * @param {number} value
 */
export function nearestIndex(positions, value) {
  let best = -1;
  let bestDistance = Infinity;
  positions.forEach((p, i) => {
    const distance = Math.abs(p - value);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = i;
    }
  });
  return best;
}

/**
 * Quantos rótulos pular para não se sobreporem.
 * @param {number} labelWidth largura de um rótulo (px)
 * @param {number} slot espaço por categoria (px)
 */
export function labelEvery(labelWidth, slot) {
  return Math.max(1, Math.ceil(labelWidth / Math.max(1, slot)));
}
