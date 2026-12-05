// @ts-check
/** Desenho das séries: linhas, áreas e barras. Funções puras, sem DOM. */
import { areaPath, linePath, num } from '../lib/path.js';
import { barSlot } from '../lib/stack.js';
import { at } from '../lib/util.js';
import { el, esc, seriesClass } from './svg.js';

/** @typedef {import('../lib/types.js').Point} Point */
/** @typedef {import('../lib/types.js').Series} Series */

/**
 * @typedef {object} SeriesSpec
 * @property {'line' | 'area' | 'bar'} kind
 * @property {boolean} horizontal só vale para barras
 * @property {boolean} stacked
 * @property {Series[]} series
 * @property {(number | null)[][]} tops valor do topo de cada ponto (igual ao valor, ou o topo da pilha)
 * @property {(number | null)[][]} bases valor da base de cada ponto (zero, ou a base da pilha)
 * @property {number[]} positions centro (barras) ou posição (linhas) de cada categoria
 * @property {number} band largura (ou altura) de cada faixa de categoria
 * @property {(value: number) => number} scale valor para pixel
 * @property {'smooth' | 'linear'} curve
 * @property {string} id prefixo único para os gradientes
 * @property {boolean} endDot destaca o último ponto (minigráficos)
 */

/**
 * @typedef {object} SeriesResult
 * @property {string} defs gradientes
 * @property {string} body formas
 * @property {(Point | null)[][]} markers pontos de cada série (vazio nas barras)
 * @property {Point[]} anchors ponto de referência de cada categoria (onde o tooltip aparece)
 */

/**
 * @param {SeriesSpec} spec
 * @returns {SeriesResult}
 */
export function renderSeries(spec) {
  return spec.kind === 'bar' ? renderBars(spec) : renderLines(spec);
}

/**
 * @param {SeriesSpec} spec
 * @returns {SeriesResult}
 */
function renderLines(spec) {
  const { series, tops, bases, positions, scale, curve, id, endDot } = spec;
  const markers = tops.map((row) =>
    row.map((value, i) => {
      const x = positions[i];
      return value === null || x === undefined ? null : { x, y: scale(value) };
    }),
  );
  const filled = spec.kind === 'area';
  let defs = '';
  let areas = '';
  let lines = '';
  let dots = '';
  series.forEach((_, s) => {
    const points = markers[s] ?? [];
    const cls = seriesClass(s);
    if (filled) {
      const bottom = (bases[s] ?? []).map((value, i) => {
        const x = positions[i];
        return value === null || x === undefined ? null : { x, y: scale(value) };
      });
      defs += `<linearGradient id="${id}-g${s}" x1="0" x2="0" y1="0" y2="1"><stop class="tk-stop-top ${cls}" offset="0"/><stop class="tk-stop-bottom ${cls}" offset="1"/></linearGradient>`;
      areas += el('path', { class: `tk-area ${cls}`, d: areaPath(points, bottom, curve), fill: `url(#${id}-g${s})` });
    }
    lines += el('path', { class: `tk-line tk-anim ${cls}`, d: linePath(points, curve), pathLength: 1, fill: 'none' });
    if (endDot) {
      const last = [...points].reverse().find((p) => p !== null);
      if (last) dots += el('circle', { class: `tk-dot ${cls}`, cx: num(last.x), cy: num(last.y), r: 2.75 });
    }
  });
  return {
    defs,
    body: areas + lines + dots,
    markers,
    anchors: anchorsOf(positions, markers, scale),
  };
}

/**
 * Ponto de referência por categoria: o mais alto entre as séries (ou a base, sem valor).
 * @param {number[]} positions
 * @param {(Point | null)[][]} markers
 * @param {(value: number) => number} scale
 * @returns {Point[]}
 */
function anchorsOf(positions, markers, scale) {
  return positions.map((x, i) => {
    let top = Infinity;
    for (const row of markers) {
      const p = row[i];
      if (p && p.y < top) top = p.y;
    }
    return { x, y: top === Infinity ? scale(0) : top };
  });
}

/**
 * @param {SeriesSpec} spec
 * @returns {SeriesResult}
 */
function renderBars(spec) {
  const { series, tops, bases, positions, band, scale, horizontal, stacked } = spec;
  const slot = barSlot(band, series.length, stacked);
  let body = '';
  /** @type {Point[]} */
  const anchors = positions.map((pos, i) => {
    // Ponta da categoria: a extremidade de barra mais distante do zero (vale para valores negativos).
    const zeroPx = scale(0);
    let extreme = zeroPx;
    series.forEach((_, s) => {
      const top = at(at(tops, s, []), i, null);
      const base = at(at(bases, s, []), i, null);
      if (top === null || base === null) return;
      const a = scale(top);
      const b = scale(base);
      const start = Math.min(a, b);
      const size = Math.max(a, b) - start;
      const rounded = Math.max(0, Math.min(4, slot.width / 2, size / 2));
      const cls = `tk-bar ${seriesClass(s)}${horizontal ? ' tk-hbar' : ''}`;
      if (horizontal) {
        body += el('rect', { class: cls, 'data-i': i, x: start, y: pos - band / 2 + slot.offset(s), width: size, height: slot.width, rx: rounded });
      } else {
        body += el('rect', { class: cls, 'data-i': i, x: pos - band / 2 + slot.offset(s), y: start, width: slot.width, height: size, rx: rounded });
      }
      if (Math.abs(a - zeroPx) > Math.abs(extreme - zeroPx)) extreme = a;
    });
    return horizontal ? { x: extreme, y: pos } : { x: pos, y: extreme };
  });
  return { defs: '', body, markers: [], anchors };
}
