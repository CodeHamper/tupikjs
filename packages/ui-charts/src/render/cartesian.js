// @ts-check
/** Gráficos cartesianos: linhas, áreas e barras, com eixos. Funções puras, sem DOM. */
import { renderAxes } from './axes.js';
import { renderSeries } from './series.js';
import { estimateWidth } from './svg.js';
import { domainOf, categoryPositions, labelEvery, linearScale, niceTicks } from '../lib/scale.js';
import { stackOffsets } from '../lib/stack.js';
import { at, clamp } from '../lib/util.js';

/** @typedef {import('../lib/types.js').ChartData} ChartData */
/** @typedef {import('../lib/types.js').CartesianGeometry} CartesianGeometry */
/** @typedef {import('../lib/types.js').SeriesKind} SeriesKind */

/**
 * @typedef {object} CartesianSpec
 * @property {'line' | 'area' | 'bar'} kind tipo padrão das séries
 * @property {number} width
 * @property {number} height
 * @property {ChartData} data
 * @property {boolean} horizontal só vale para barras
 * @property {boolean} stacked só vale para barras e áreas
 * @property {'smooth' | 'linear'} curve
 * @property {boolean} axes minigráficos não têm eixos
 * @property {boolean} [mixed] aceitar type por série (line, area e bar)
 * @property {(value: number) => string} fmt
 * @property {(value: number, step: number) => string} axisFmt
 * @property {(label: string) => string} labelFmt
 * @property {boolean} [valueLabels] rótulos de valor junto a barras e pontos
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
  const baseKind = kind;
  /** @type {SeriesKind[]} */
  const kinds = data.series.map((series) => {
    const type = series.type;
    if (spec.mixed !== false && (type === 'bar' || type === 'line' || type === 'area')) return type;
    return baseKind;
  });
  const hasNonBar = kinds.some((seriesKind) => seriesKind !== 'bar');
  const horizontal = baseKind === 'bar' && spec.horizontal && !hasNonBar;
  const rightUsed = axes && !horizontal && data.series.some((series) => series.axis === 'right');
  /** @type {('left' | 'right')[]} */
  const sides = data.series.map((series) => (rightUsed && series.axis === 'right' ? 'right' : 'left'));
  const stacked = spec.stacked;

  /** @type {((number | null)[] | undefined)[]} */
  const tops = data.series.map((series) => series.values.slice());
  /** @type {((number | null)[] | undefined)[]} */
  const bases = data.series.map((series) => series.values.map(() => 0));
  /** @type {boolean[]} */
  const stackedSeries = data.series.map((_, i) => stacked && (kinds[i] === 'bar' || kinds[i] === 'area'));
  if (stacked) {
    /** @type {Map<string, number[]>} */
    const groups = new Map();
    data.series.forEach((_, i) => {
      if (!stackedSeries[i]) return;
      const key = `${sides[i] ?? 'left'}:${kinds[i] ?? baseKind}`;
      const list = groups.get(key) ?? [];
      list.push(i);
      groups.set(key, list);
    });
    for (const indices of groups.values()) {
      const offsets = stackOffsets(indices.map((i) => data.series[i]?.values ?? []));
      indices.forEach((si, rowIndex) => {
        const row = offsets[rowIndex] ?? [];
        tops[si] = row.map((cell) => (cell ? cell.y1 : null));
        bases[si] = row.map((cell) => (cell ? cell.y0 : null));
      });
    }
  }

  const plotLength = horizontal ? width : height;
  const tickPer = horizontal ? 90 : 56;

  /**
   * @param {'left' | 'right'} side
   */
  function axisGroup(side) {
    const indices = data.series.map((_, i) => i).filter((i) => sides[i] === side);
    if (indices.length === 0) return null;
    let includeZero = false;
    /** @type {(number | null)[]} */
    const values = [];
    for (const i of indices) {
      const seriesKind = kinds[i] ?? baseKind;
      if (seriesKind === 'bar' || seriesKind === 'area') includeZero = true;
      for (let j = 0; j < count; j++) {
        const top = at(tops[i] ?? [], j, null);
        if (top !== null) values.push(top);
        if (stackedSeries[i]) {
          const base = at(bases[i] ?? [], j, null);
          if (base !== null) values.push(base);
        }
      }
    }
    const domain = domainOf(values, includeZero);
    const ticks = axes ? niceTicks(domain[0], domain[1], tickCount(plotLength, tickPer)) : null;
    const tickLabels = ticks ? ticks.ticks.map((tick) => spec.axisFmt(tick, ticks.step)) : [];
    return {
      indices,
      domain,
      scaleDomain: /** @type {[number, number]} */ (ticks ? [ticks.min, ticks.max] : domain),
      ticks,
      tickLabels,
    };
  }

  const leftGroup = axisGroup('left');
  const rightGroup = rightUsed ? axisGroup('right') : null;
  const categoryLabels = data.labels.map((label) => spec.labelFmt(label));
  const left = axes
    ? horizontal
      ? Math.min(widest(categoryLabels), width * 0.4) + 14
      : leftGroup
        ? widest(leftGroup.tickLabels) + 14
        : 14
    : 2;
  const right = axes ? (rightGroup ? widest(rightGroup.tickLabels) + 14 : 14) : 6;
  const top = axes ? 12 : 4;
  const bottom = axes ? 28 : 2;
  const plot = { x0: left, x1: width - right, y0: top, y1: height - bottom };
  if (plot.x1 <= plot.x0 || plot.y1 <= plot.y0) return null;

  const range = /** @type {[number, number]} */ (horizontal ? [plot.x0, plot.x1] : [plot.y1, plot.y0]);
  const leftDomain = leftGroup?.scaleDomain ?? rightGroup?.scaleDomain ?? [0, 1];
  const leftScale = linearScale(leftDomain, range);
  const rightScale = rightGroup ? linearScale(rightGroup.scaleDomain, range) : leftScale;
  /** @type {((value: number) => number)[]} */
  const scales = data.series.map((_, i) => (sides[i] === 'right' ? rightScale : leftScale));
  const bandMode = kinds.some((seriesKind) => seriesKind === 'bar') ? 'center' : 'edge';
  const span = horizontal ? plot.y1 - plot.y0 : plot.x1 - plot.x0;
  const positions =
    horizontal && kinds.some((seriesKind) => seriesKind === 'bar')
      ? categoryPositions(count, plot.y0, plot.y1, bandMode)
      : categoryPositions(count, plot.x0, plot.x1, bandMode);
  const band = span / Math.max(1, count);
  const slot = bandMode === 'center' ? band : count > 1 ? span / (count - 1) : span;
  // Na horizontal os rótulos se empilham: o que conta é a altura da linha (16px) contra a altura da banda.
  const every = horizontal ? labelEvery(16, band) : labelEvery(widest(categoryLabels) + 12, slot);

  const series = renderSeries({
    kinds,
    horizontal,
    stacked,
    series: data.series,
    tops: tops.map((row) => row ?? []),
    bases: bases.map((row) => row ?? []),
    positions,
    band,
    scales,
    curve: spec.curve,
    id: spec.id,
    endDot: !axes,
    valueLabels: Boolean(spec.valueLabels) && axes,
    fmt: spec.fmt,
  });
  const axisSvg = axes
    ? renderAxes({
        horizontal,
        plot,
        ticks: leftGroup?.ticks ? leftGroup.ticks.ticks : [],
        tickLabels: leftGroup ? leftGroup.tickLabels : [],
        scale: leftScale,
        left: Boolean(leftGroup),
        right: Boolean(rightGroup),
        rightTicks: rightGroup?.ticks ? rightGroup.ticks.ticks : [],
        rightTickLabels: rightGroup ? rightGroup.tickLabels : [],
        rightScale: rightGroup ? rightScale : leftScale,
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
