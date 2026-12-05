// @ts-check
/** Gráficos cartesianos: linhas, áreas e barras, com eixos. Funções puras, sem DOM. */
import { renderAxes } from './axes.js';
import { renderSeries } from './series.js';
import { estimateWidth } from './svg.js';
import { domainOf, categoryPositions, labelEvery, linearScale, niceTicks } from '../lib/scale.js';
import { stackOffsets } from '../lib/stack.js';
import { clamp } from '../lib/util.js';

/** @typedef {import('../lib/types.js').ChartData} ChartData */
/** @typedef {import('../lib/types.js').CartesianGeometry} CartesianGeometry */

/**
 * @typedef {object} CartesianSpec
 * @property {'line' | 'area' | 'bar'} kind
 * @property {number} width
 * @property {number} height
 * @property {ChartData} data
 * @property {boolean} horizontal só vale para barras
 * @property {boolean} stacked só vale para barras e áreas
 * @property {'smooth' | 'linear'} curve
 * @property {boolean} axes minigráficos não têm eixos
 * @property {(value: number) => string} fmt
 * @property {(value: number, step: number) => string} axisFmt
 * @property {(label: string) => string} labelFmt
 * @property {string} id
 */

/**
 * @param {number} size tamanho do eixo de valores em pixels
 * @param {number} perTick pixels por marca desejada
 */
function tickCount(size, perTick) {
  return clamp(Math.round(size / perTick), 2, 6);
}

/**
 * @param {string[]} labels
 */
function widest(labels) {
  return labels.reduce((max, label) => Math.max(max, estimateWidth(label)), 0);
}

/**
 * @param {CartesianSpec} spec
 * @returns {{ defs: string, body: string, geometry: CartesianGeometry } | null} null sem dados ou sem espaço
 */
export function renderCartesian(spec) {
  const { width, height, data, kind, axes } = spec;
  const count = data.labels.length;
  if (count === 0 || data.series.length === 0) return null;
  const horizontal = kind === 'bar' && spec.horizontal;
  const stacked = spec.stacked && (kind === 'bar' || kind === 'area');

  const matrix = data.series.map((series) => series.values);
  const offsets = stacked ? stackOffsets(matrix) : null;
  const tops = offsets ? offsets.map((row) => row.map((c) => (c ? c.y1 : null))) : matrix;
  const bases = offsets ? offsets.map((row) => row.map((c) => (c ? c.y0 : null))) : matrix.map((row) => row.map(() => 0));
  const zero = kind === 'bar' || kind === 'area';
  // Só o empilhado tem base própria; sem ele, a base zero viria das barras e áreas (zero), não de linha e sparkline.
  const domain = domainOf(offsets ? [...tops.flat(), ...bases.flat()] : tops.flat(), zero);

  const plotLength = horizontal ? width : height;
  const ticks = axes ? niceTicks(domain[0], domain[1], tickCount(plotLength, horizontal ? 90 : 56)) : null;
  /** @type {[number, number]} */
  const valueDomain = ticks ? [ticks.min, ticks.max] : domain;
  const tickLabels = ticks ? ticks.ticks.map((tick) => spec.axisFmt(tick, ticks.step)) : [];
  const categoryLabels = data.labels.map((label) => spec.labelFmt(label));

  const left = axes ? (horizontal ? Math.min(widest(categoryLabels), width * 0.4) + 14 : widest(tickLabels) + 14) : 2;
  const right = axes ? 14 : 6;
  const top = axes ? 12 : 4;
  const bottom = axes ? 28 : 2;
  const plot = { x0: left, x1: width - right, y0: top, y1: height - bottom };
  if (plot.x1 <= plot.x0 || plot.y1 <= plot.y0) return null;

  const valueScale = horizontal
    ? linearScale(valueDomain, [plot.x0, plot.x1])
    : linearScale(valueDomain, [plot.y1, plot.y0]);
  const bandMode = kind === 'bar' ? 'center' : 'edge';
  const span = horizontal ? plot.y1 - plot.y0 : plot.x1 - plot.x0;
  const positions =
    horizontal && kind === 'bar'
      ? categoryPositions(count, plot.y0, plot.y1, bandMode)
      : categoryPositions(count, plot.x0, plot.x1, bandMode);
  const band = span / Math.max(1, count);
  const slot = bandMode === 'center' ? band : count > 1 ? span / (count - 1) : span;
  // Na horizontal os rótulos se empilham: o que conta é a altura da linha (16px) contra a altura da banda.
  const every = horizontal ? labelEvery(16, band) : labelEvery(widest(categoryLabels) + 12, slot);

  const series = renderSeries({
    kind,
    horizontal,
    stacked,
    series: data.series,
    tops,
    bases,
    positions,
    band,
    scale: valueScale,
    curve: spec.curve,
    id: spec.id,
    endDot: !axes,
  });
  const axisSvg = axes
    ? renderAxes({
        horizontal,
        plot,
        ticks: ticks ? ticks.ticks : [],
        tickLabels,
        scale: valueScale,
        positions,
        categoryLabels,
        every,
        edge: bandMode === 'edge',
      })
    : '';
  return {
    defs: series.defs,
    body: axisSvg + series.body,
    geometry: {
      kind: 'cartesian',
      axis: horizontal ? 'y' : 'x',
      positions,
      anchors: series.anchors,
      markers: series.markers,
      plot: { x0: plot.x0, x1: plot.x1, y0: plot.y0, y1: plot.y1 },
    },
  };
}
