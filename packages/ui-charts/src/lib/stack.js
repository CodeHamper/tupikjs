// @ts-check
/** Empilhamento e geometria das barras agrupadas. Funções puras, sem DOM. */
import { at } from './util.js';

/**
 * Empilha séries por índice: positivos crescem a partir de zero, negativos descem a partir de zero.
 * @param {readonly (readonly (number | null)[])[]} matrix uma linha por série
 * @returns {(({ y0: number, y1: number } | null))[][]} mesma forma; y0 é a base e y1 o topo
 */
export function stackOffsets(matrix) {
  const width = Math.max(0, ...matrix.map((row) => row.length));
  /** @type {number[]} */
  const up = Array.from({ length: width }, () => 0);
  /** @type {number[]} */
  const down = Array.from({ length: width }, () => 0);
  return matrix.map((row) =>
    row.map((value, j) => {
      if (value === null || !Number.isFinite(value)) return null;
      const base = value >= 0 ? at(up, j, 0) : at(down, j, 0);
      const top = base + value;
      if (value >= 0) up[j] = top;
      else down[j] = top;
      return { y0: base, y1: top };
    }),
  );
}

/**
 * Largura e deslocamento de cada barra dentro da faixa de uma categoria.
 * Agrupadas dividem 72% da faixa entre as séries; empilhadas usam esses 72% inteiros.
 * @param {number} band largura da faixa da categoria (px)
 * @param {number} seriesCount
 * @param {boolean} stacked
 */
export function barSlot(band, seriesCount, stacked) {
  const group = band * 0.72;
  const count = stacked ? 1 : Math.max(1, seriesCount);
  const width = group / count;
  const start = (band - group) / 2;
  return {
    width,
    start,
    /** @param {number} series */
    offset: (series) => start + (stacked ? 0 : series * width),
  };
}
