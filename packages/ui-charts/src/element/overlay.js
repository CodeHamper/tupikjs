// @ts-check
/** Camada de interação: cursor, conteúdo do tooltip e legenda. Usa o DOM só para criar e ler nós SVG/HTML. */
import { SVG_NS, seriesClass } from '../render/svg.js';
import { totalOf } from '../lib/data.js';

/** @typedef {import('../lib/types.js').Geometry} Geometry */
/** @typedef {import('../lib/types.js').ChartData} ChartData */
/** @typedef {import('../lib/types.js').ChartType} ChartType */
/** @typedef {import('../lib/types.js').Point} Point */
/** @typedef {import('./tooltip.js').TipRow} TipRow */
/** @typedef {import('../lib/types.js').Series} Series */
/** @typedef {import('../lib/types.js').SeriesDash} SeriesDash */

/**
 * Dash que realmente aparece na série: barras, minigráficos e radiais ignoram `dash`.
 * @param {ChartType} type
 * @param {Series} series
 * @returns {SeriesDash | undefined}
 */
function visibleDash(type, series) {
  if (type !== 'line' && type !== 'area' && type !== 'bar') return undefined;
  const kind = series.type === 'bar' || series.type === 'line' || series.type === 'area' ? series.type : type;
  return kind === 'bar' ? undefined : series.dash;
}

/**
 * @typedef {object} Cursor
 * @property {SVGGElement} group
 * @property {SVGLineElement} line
 * @property {SVGCircleElement[]} dots um ponto por série
 */

/**
 * Cursor vertical com um ponto por série (linhas e áreas).
 * @param {number} seriesCount
 * @returns {Cursor}
 */
export function createCursor(seriesCount) {
  const group = /** @type {SVGGElement} */ (document.createElementNS(SVG_NS, 'g'));
  group.setAttribute('class', 'tk-cursor');
  const line = /** @type {SVGLineElement} */ (document.createElementNS(SVG_NS, 'line'));
  line.setAttribute('class', 'tk-cursor-line');
  group.append(line);
  /** @type {SVGCircleElement[]} */
  const dots = [];
  for (let s = 0; s < seriesCount; s++) {
    const dot = /** @type {SVGCircleElement} */ (document.createElementNS(SVG_NS, 'circle'));
    dot.setAttribute('class', `tk-dot ${seriesClass(s)}`);
    dot.setAttribute('r', '4');
    group.append(dot);
    dots.push(dot);
  }
  return { group, line, dots };
}

/**
 * Move o cursor para a categoria index (valores em coordenadas do viewBox).
 * @param {Cursor} cursor
 * @param {Extract<Geometry, { kind: 'cartesian' }>} geometry
 * @param {number} index
 */
export function moveCursor(cursor, geometry, index) {
  const x = geometry.positions[index];
  if (x === undefined) return;
  cursor.line.setAttribute('x1', String(x));
  cursor.line.setAttribute('x2', String(x));
  cursor.line.setAttribute('y1', String(geometry.plot.y0));
  cursor.line.setAttribute('y2', String(geometry.plot.y1));
  cursor.dots.forEach((dot, s) => {
    const point = geometry.markers[s]?.[index];
    dot.setAttribute('visibility', point ? 'visible' : 'hidden');
    if (point) {
      dot.setAttribute('cx', String(point.x));
      dot.setAttribute('cy', String(point.y));
    }
  });
}

/**
 * Converte coordenadas da tela para o viewBox do SVG.
 * @param {SVGSVGElement} svg
 * @param {number} clientX
 * @param {number} clientY
 * @returns {Point}
 */
export function toViewBox(svg, clientX, clientY) {
  const rect = svg.getBoundingClientRect();
  const scale = svg.viewBox.baseVal.width / (rect.width || 1);
  return { x: (clientX - rect.left) * scale, y: (clientY - rect.top) * scale };
}

/**
 * Ponto de referência da categoria (onde o tooltip ancora), no viewBox.
 * @param {Geometry} geometry
 * @param {number} index
 * @returns {Point | null}
 */
export function anchorOf(geometry, index) {
  if (geometry.kind === 'cartesian') return geometry.anchors[index] ?? null;
  return geometry.slices.find((slice) => slice.index === index)?.anchor ?? null;
}

/**
 * Título e linhas do tooltip para a categoria index.
 * @param {{ type: ChartType, data: ChartData, geometry: Geometry, fmt: (v: number) => string, pctFmt: (v: number) => string, labelLong: (label: string) => string, noValue: string }} context
 * @param {number} index
 * @returns {{ title: string, rows: TipRow[] }}
 */
export function tooltipContent(context, index) {
  const { type, data, geometry, fmt, pctFmt, labelLong, noValue } = context;
  const label = data.labels[index] ?? '';
  if (geometry.kind === 'radial') {
    const values = data.series[0]?.values ?? [];
    const total = totalOf(values);
    const value = values[index];
    const text = value === null || value === undefined ? noValue : `${fmt(value)} (${pctFmt(total > 0 ? value / total : 0)})`;
    return { title: label, rows: [{ cls: seriesClass(index), name: data.series[0]?.name ?? '', value: text }] };
  }
  return {
    title: labelLong(label),
    rows: data.series.map((series, s) => {
      const value = series.values[index];
      /** @type {TipRow} */
      const row = { cls: seriesClass(s), name: series.name, value: value === null || value === undefined ? noValue : fmt(value) };
      const dash = visibleDash(type, series);
      if (dash !== undefined) row.dash = dash;
      return row;
    }),
  };
}

/**
 * Itens da legenda: séries (várias) ou fatias (rosca e pizza). Sem legenda para o resto.
 * @param {{ type: ChartType, data: ChartData, geometry: Geometry | null, pctFmt: (v: number) => string }} context
 * @returns {{ cls: string, name: string, value?: string, dash?: import('../lib/types.js').SeriesDash }[]}
 */
export function legendItems({ type, data, geometry, pctFmt }) {
  if (type === 'donut' || type === 'pie') {
    const values = data.series[0]?.values ?? [];
    const total = totalOf(values);
    return data.labels.flatMap((name, index) => {
      const value = values[index];
      if (value === null || value === undefined || value <= 0 || total <= 0) return [];
      return [{ cls: seriesClass(index), name, value: pctFmt(value / total) }];
    });
  }
  if (geometry?.kind !== 'cartesian' || data.series.length < 2) return [];
  return data.series.map((series, s) => {
    const item = { cls: seriesClass(s), name: series.name };
    const dash = visibleDash(type, series);
    return dash === undefined ? item : { ...item, dash };
  });
}
