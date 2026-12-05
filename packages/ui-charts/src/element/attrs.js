// @ts-check
/** Leitura e validação dos atributos do gráfico. Sem DOM além do Element recebido. */

/** @typedef {import('../lib/types.js').NumberFormat} NumberFormat */
/** @typedef {import('../lib/types.js').ChartType} ChartType */

/** Tipos aceitos em type="". */
export const CHART_TYPES = /** @type {const} */ (['line', 'area', 'bar', 'donut', 'pie', 'gauge', 'sparkline']);

/** Altura padrão por tipo, em pixels. */
const HEIGHTS = /** @type {Record<ChartType, number>} */ ({
  line: 280,
  area: 280,
  bar: 280,
  donut: 280,
  pie: 280,
  gauge: 180,
  sparkline: 48,
});

/** Nomes da paleta do tema (--tk-chart-brand etc.) aceitos em colors="". */
const PALETTE_NAMES = /** @type {const} */ (['brand', 'accent', 'success', 'warning', 'danger', 'info', 'neutral']);

/**
 * @param {string | null} value
 * @returns {NumberFormat}
 */
export function formatOf(value) {
  switch (value) {
    case 'compact':
    case 'percent':
    case 'currency':
      return value;
    default:
      return 'number';
  }
}

/**
 * Nome da paleta, ou undefined se não existir.
 * @param {string} name
 */
export function paletteOf(name) {
  return PALETTE_NAMES.find((palette) => palette === name);
}

/**
 * Número de um atributo, ou o padrão.
 * @param {Element} element
 * @param {string} name
 * @param {number} fallback
 */
export function numberAttr(element, name, fallback) {
  const raw = element.getAttribute(name);
  const value = raw === null ? NaN : Number(raw);
  return Number.isFinite(value) ? value : fallback;
}

/**
 * Altura em pixels: o atributo height (24 a 1000) ou o padrão do tipo.
 * @param {string | null} raw
 * @param {ChartType} type
 */
export function toHeight(raw, type) {
  const value = raw === null ? NaN : Number(raw);
  return Number.isFinite(value) && value > 0 ? Math.min(1000, Math.max(24, value)) : HEIGHTS[type];
}
