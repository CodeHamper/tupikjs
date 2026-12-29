// @ts-check
/** Ponto de entrada da renderização: escolhe o desenho pelo tipo e monta o <svg>. Sem DOM. */
import { renderCartesian } from './cartesian.js';
import { renderDonut, renderGauge } from './radial.js';
import { el, esc, svgRoot } from './svg.js';

/** @typedef {import('../lib/types.js').ChartType} ChartType */
/** @typedef {import('../lib/types.js').ChartData} ChartData */
/** @typedef {import('../lib/types.js').Geometry} Geometry */

/**
 * @typedef {object} ChartSpec
 * @property {ChartType} type
 * @property {number} width px
 * @property {number} height px
 * @property {ChartData} data
 * @property {boolean} horizontal barras horizontais
 * @property {boolean} stacked empilhar (barras e áreas)
 * @property {'smooth' | 'linear'} curve
 * @property {boolean} filled minigráfico com área preenchida
 * @property {(value: number) => string} fmt formato do valor
 * @property {(value: number, step: number) => string} axisFmt formato das marcas do eixo
 * @property {(label: string) => string} labelFmt formato dos rótulos de categoria
 * @property {(value: number) => string} pctFmt formato de porcentagem (fração)
 * @property {boolean} valueLabels rótulos de valor junto a barras e pontos
 * @property {number} min limite inferior do medidor
 * @property {number} max limite superior do medidor
 * @property {string} label texto central (rosca) ou legenda do medidor
 * @property {string} id prefixo único (gradientes)
 * @property {boolean} animate desenha com animação de entrada
 * @property {string} emptyText texto quando não há dados
 */

/**
 * Dados sem opções por série: minigráficos ignoram type, axis, dash e value-labels.
 * @param {ChartData} data
 * @returns {ChartData}
 */
function plainData(data) {
  return {
    labels: data.labels,
    series: data.series.map((series) => ({ name: series.name, values: series.values })),
  };
}

/**
 * @param {ChartSpec} spec
 * @returns {{ svg: string, geometry: Geometry | null }}
 */
export function renderChart(spec) {
  const { type, width, height, emptyText } = spec;
  /** @type {{ defs: string, body: string, geometry: Geometry | null }} */
  let drawn = { defs: '', body: '', geometry: null };
  if (type === 'gauge') {
    const value = spec.data.series[0]?.values[0];
    const body = value === null || value === undefined ? null : renderGauge({ width, height, value, min: spec.min, max: spec.max, fmt: spec.fmt, label: spec.label });
    drawn = { defs: '', body: body ?? '', geometry: null };
  } else if (type === 'donut' || type === 'pie') {
    const donut = renderDonut({ width, height, data: spec.data, ring: type === 'donut', fmt: spec.fmt, label: spec.label });
    if (donut) drawn = { defs: '', body: donut.body, geometry: donut.geometry };
  } else {
    const cartesian = renderCartesian({
      kind: type === 'bar' ? 'bar' : type === 'area' || (type === 'sparkline' && spec.filled) ? 'area' : 'line',
      width,
      height,
      data: type === 'sparkline' ? plainData(spec.data) : spec.data,
      horizontal: spec.horizontal,
      stacked: spec.stacked,
      curve: spec.curve,
      axes: type !== 'sparkline',
      mixed: type === 'bar' || type === 'line' || type === 'area',
      fmt: spec.fmt,
      axisFmt: spec.axisFmt,
      labelFmt: spec.labelFmt,
      valueLabels: Boolean(spec.valueLabels) && (type === 'bar' || type === 'line' || type === 'area'),
      id: spec.id,
    });
    if (cartesian) drawn = cartesian;
  }
  const body = drawn.body || el('text', { class: 'tk-empty', x: width / 2, y: height / 2, 'text-anchor': 'middle' }, esc(emptyText));
  const className = ['tk-svg', `tk-${type}`, spec.animate ? 'tk-fresh' : ''].filter(Boolean).join(' ');
  return { svg: svgRoot({ width, height, className, defs: drawn.defs, body }), geometry: drawn.geometry };
}
