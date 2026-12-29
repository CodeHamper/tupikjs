// @ts-check
/** Desenho das séries: linhas, áreas e barras. Funções puras, sem DOM. */
import { areaPath, linePath, num } from '../lib/path.js';
import { barSlot } from '../lib/stack.js';
import { labelEvery } from '../lib/scale.js';
import { at } from '../lib/util.js';
import { el, esc, estimateWidth, seriesClass } from './svg.js';

/** @typedef {import('../lib/types.js').Point} Point */
/** @typedef {import('../lib/types.js').Series} Series */
/** @typedef {import('../lib/types.js').SeriesKind} SeriesKind */

/**
 * @typedef {object} SeriesSpec
 * @property {SeriesKind[]} kinds tipo de cada série
 * @property {boolean} horizontal só vale para barras
 * @property {boolean} stacked
 * @property {Series[]} series
 * @property {(number | null)[][]} tops valor do topo de cada ponto (igual ao valor, ou o topo da pilha)
 * @property {(number | null)[][]} bases valor da base de cada ponto (zero, ou a base da pilha)
 * @property {number[]} positions centro (barras) ou posição (linhas) de cada categoria
 * @property {number} band largura (ou altura) de cada faixa de categoria
 * @property {((value: number) => number)[]} scales escala de cada série (eixo esquerdo ou direito)
 * @property {'smooth' | 'linear'} curve
 * @property {string} id prefixo único para os gradientes
 * @property {boolean} endDot destaca o último ponto (minigráficos)
 * @property {boolean} valueLabels rótulos de valor junto a barras e pontos
 * @property {(value: number) => string} fmt formato dos valores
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
  const { series, kinds, tops, bases, positions, scales, curve, id, endDot, horizontal, band, stacked } = spec;
  /** @type {number[]} */
  const barIndices = [];
  /** @type {number[]} */
  const lineIndices = [];
  kinds.forEach((seriesKind, i) => {
    if (seriesKind === 'bar') barIndices.push(i);
    else lineIndices.push(i);
  });
  const fallbackScale = scales[0] ?? ((value) => value);
  /** @type {Map<number, number>} */
  const barOrdinal = new Map();
  barIndices.forEach((si, ordinal) => barOrdinal.set(si, ordinal));
  const slot = barSlot(band, Math.max(1, barIndices.length), stacked);

  const markers = series.map((_, si) => {
    if (kinds[si] === 'bar') return [];
    const scale = scales[si] ?? fallbackScale;
    return (tops[si] ?? []).map((value, i) => {
      const x = positions[i];
      return value === null || value === undefined || x === undefined ? null : { x, y: scale(value) };
    });
  });

  let barBody = '';
  /** @type {Point[]} */
  const barAnchors = positions.map((pos, i) => {
    let extreme = 0;
    let bestDistance = -1;
    let hasBar = false;
    let zeroFallback = 0;
    barIndices.forEach((si, ordinal) => {
      const scale = scales[si] ?? fallbackScale;
      const top = at(at(tops, si, []), i, null);
      const base = at(at(bases, si, []), i, null);
      if (!hasBar) zeroFallback = scale(0);
      if (top === null || base === null) return;
      hasBar = true;
      const a = scale(top);
      const b = scale(base);
      const start = Math.min(a, b);
      const size = Math.max(a, b) - start;
      const rounded = Math.max(0, Math.min(4, slot.width / 2, size / 2));
      const cls = `tk-bar ${seriesClass(si)}${horizontal ? ' tk-hbar' : ''}`;
      const offset = pos - band / 2 + slot.offset(ordinal);
      if (horizontal) {
        barBody += el('rect', { class: cls, 'data-i': i, x: start, y: offset, width: size, height: slot.width, rx: rounded });
      } else {
        barBody += el('rect', { class: cls, 'data-i': i, x: offset, y: start, width: slot.width, height: size, rx: rounded });
      }
      const distance = Math.abs(a - scale(0));
      if (distance > bestDistance) {
        bestDistance = distance;
        extreme = a;
      }
    });
    if (!hasBar) extreme = zeroFallback;
    return horizontal ? { x: extreme, y: pos } : { x: pos, y: extreme };
  });

  /** @type {Point[]} */
  const lineAnchors = positions.map((pos, i) => {
    let top = Infinity;
    for (const si of lineIndices) {
      const point = markers[si]?.[i];
      if (point && point.y < top) top = point.y;
    }
    const fallback = lineIndices[0] === undefined ? fallbackScale(0) : (scales[lineIndices[0]] ?? fallbackScale)(0);
    return { x: pos, y: top === Infinity ? fallback : top };
  });

  let defs = '';
  let areas = '';
  let lines = '';
  let dots = '';
  series.forEach((item, si) => {
    const seriesKind = kinds[si] ?? 'line';
    if (seriesKind === 'bar') return;
    const scale = scales[si] ?? fallbackScale;
    const points = markers[si] ?? [];
    const cls = seriesClass(si);
    const dashCls = item.dash ? ` tk-dash-${item.dash}` : '';
    if (seriesKind === 'area') {
      const bottom = (bases[si] ?? []).map((value, i) => {
        const x = positions[i];
        return value === null || value === undefined || x === undefined ? null : { x, y: scale(value) };
      });
      defs += `<linearGradient id="${id}-g${si}" x1="0" x2="0" y1="0" y2="1"><stop class="tk-stop-top ${cls}" offset="0"/><stop class="tk-stop-bottom ${cls}" offset="1"/></linearGradient>`;
      areas += el('path', { class: `tk-area ${cls}${dashCls}`, d: areaPath(points, bottom, curve), fill: `url(#${id}-g${si})` });
    }
    // pathLength=1 normaliza stroke-dasharray na animação; num traço tracejado ele encurtaria o padrão CSS a uma unidade.
    lines += el('path', { class: `tk-line tk-anim ${cls}${dashCls}`, d: linePath(points, curve), pathLength: dashCls ? undefined : 1, fill: 'none' });
    if (endDot) {
      const last = [...points].reverse().find((p) => p !== null);
      if (last) dots += el('circle', { class: `tk-dot ${cls}`, cx: num(last.x), cy: num(last.y), r: 2.75 });
    }
  });

  let labels = '';
  if (spec.valueLabels && series.length > 0) {
    const texts = series.map((item) =>
      item.values.map((value) => (value === null || value === undefined ? '' : spec.fmt(value))),
    );
    const maxWidth = texts.reduce((max, row) => row.reduce((width, text) => Math.max(width, estimateWidth(text)), max), 0);
    const spacing = positions.length > 1 ? Math.abs((positions[1] ?? 0) - (positions[0] ?? 0)) : band;
    const categoryEvery = labelEvery(maxWidth + 8, spacing);
    // Na horizontal o espaço entre séries é vertical: conta a altura do texto (~12px), não a largura da faixa.
    const labelWidth = horizontal ? 12 : maxWidth + 4;
    const barSeriesEvery = barIndices.length > 1 ? labelEvery(labelWidth, slot.width) : 1;
    series.forEach((item, si) => {
      const seriesKind = kinds[si] ?? 'line';
      const scale = scales[si] ?? fallbackScale;
      const rowTexts = texts[si] ?? [];
      for (let i = 0; i < positions.length; i++) {
        if (i % categoryEvery !== 0) continue;
        const text = rowTexts[i] ?? '';
        if (!text) continue;
        const pos = positions[i];
        if (pos === undefined) continue;
        if (seriesKind === 'bar') {
          const ordinal = barOrdinal.get(si) ?? 0;
          if (ordinal % barSeriesEvery !== 0) continue;
          const top = at(at(tops, si, []), i, null);
          const base = at(at(bases, si, []), i, null);
          if (top === null || base === null) continue;
          const value = item.values[i];
          const a = scale(top);
          const b = scale(base);
          if (horizontal) {
            const y = pos - band / 2 + slot.offset(ordinal) + slot.width / 2 + 4;
            const positive = (value ?? 0) >= 0;
            const x = positive ? Math.max(a, b) + 6 : Math.min(a, b) - 6;
            labels += el('text', { class: 'tk-value-label', x, y, 'text-anchor': positive ? 'start' : 'end' }, esc(text));
          } else {
            const x = pos - band / 2 + slot.offset(ordinal) + slot.width / 2;
            const positive = (value ?? 0) >= 0;
            const y = positive ? Math.max(10, Math.min(a, b) - 5) : Math.max(a, b) + 12;
            labels += el('text', { class: 'tk-value-label', x, y, 'text-anchor': 'middle' }, esc(text));
          }
          continue;
        }
        const point = markers[si]?.[i];
        if (!point) continue;
        labels += el('text', { class: 'tk-value-label', x: point.x, y: Math.max(10, point.y - 6), 'text-anchor': 'middle' }, esc(text));
      }
    });
  }

  let anchors = barAnchors;
  if (barIndices.length === 0) anchors = lineAnchors;
  else if (lineIndices.length > 0) {
    anchors = positions.map((pos, i) => {
      const bar = barAnchors[i];
      const line = lineAnchors[i];
      if (!bar) return line ?? { x: pos, y: fallbackScale(0) };
      if (!line) return bar;
      return line.y <= bar.y ? line : bar;
    });
  }
  return {
    defs,
    body: barBody + areas + lines + dots + labels,
    markers: lineIndices.length > 0 ? markers : [],
    anchors,
  };
}
