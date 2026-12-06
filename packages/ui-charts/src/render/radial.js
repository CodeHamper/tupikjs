// @ts-check
/** Rosca, pizza e medidor. Funções puras, sem DOM. */
import { arcLine, arcPath, polar } from '../lib/path.js';
import { TAU, clamp } from '../lib/util.js';
import { el, esc, seriesClass } from './svg.js';

/** @typedef {import('../lib/types.js').ChartData} ChartData */
/** @typedef {import('../lib/types.js').RadialGeometry} RadialGeometry */

/**
 * Rosca (ring: true) ou pizza. Fatias começam no topo e seguem no sentido horário.
 * @param {{ width: number, height: number, data: ChartData, ring: boolean, fmt: (v: number) => string, label: string }} spec
 * @returns {{ body: string, geometry: RadialGeometry } | null}
 */
export function renderDonut(spec) {
  const { width, height, data, ring, fmt, label } = spec;
  const values = data.series[0]?.values ?? [];
  /** @type {{ index: number, label: string, value: number }[]} */
  const items = [];
  data.labels.forEach((name, index) => {
    const value = values[index];
    if (value !== null && value !== undefined && value > 0) items.push({ index, label: name, value });
  });
  const total = items.reduce((sum, item) => sum + item.value, 0);
  if (total <= 0) return null;

  const cx = width / 2;
  const cy = height / 2;
  const outer = Math.max(0, Math.min(width, height) / 2 - 4);
  const inner = ring ? outer * 0.64 : 0;
  const anchorRadius = ring ? (outer + inner) / 2 : outer * 0.62;
  let angle = -Math.PI / 2;
  let body = '';
  /** @type {RadialGeometry['slices']} */
  const slices = [];
  for (const item of items) {
    const end = angle + (item.value / total) * TAU;
    body += el('path', { class: `tk-slice ${seriesClass(item.index)}`, 'data-i': item.index, d: arcPath(cx, cy, outer, inner, angle, end) });
    slices.push({ index: item.index, a0: angle, a1: end, anchor: polar(cx, cy, anchorRadius, (angle + end) / 2) });
    angle = end;
  }
  if (ring) {
    body += el('text', { class: 'tk-center-value', x: cx, y: label ? cy - 2 : cy + 6, 'text-anchor': 'middle' }, esc(fmt(total)));
    if (label) body += el('text', { class: 'tk-center-label', x: cx, y: cy + 18, 'text-anchor': 'middle' }, esc(label));
  }
  return { body, geometry: { kind: 'radial', cx, cy, inner, outer, slices } };
}

/**
 * Medidor em arco de 180 graus com valor no centro. Sem interação: o valor já está escrito.
 * @param {{ width: number, height: number, value: number, min: number, max: number, fmt: (v: number) => string, label: string }} spec
 * @returns {string | null} null se não houver espaço
 */
export function renderGauge(spec) {
  const { width, height, value, min, max, fmt, label } = spec;
  const radius = Math.min((width - 32) / 2, height - 40);
  if (radius <= 10) return null;
  const cx = width / 2;
  const cy = height - 28;
  const thickness = Math.max(8, radius * 0.16);
  const mid = radius - thickness / 2;
  const range = max - min;
  const fraction = range === 0 ? 0 : clamp((value - min) / range, 0, 1);
  const track = el('path', { class: 'tk-gauge-track', d: arcLine(cx, cy, mid, -Math.PI, 0), 'stroke-width': thickness, fill: 'none' });
  const fill =
    fraction > 0
      ? el('path', { class: `tk-gauge-value tk-anim ${seriesClass(0)}`, d: arcLine(cx, cy, mid, -Math.PI, -Math.PI + fraction * Math.PI), 'stroke-width': thickness, pathLength: 1, fill: 'none' })
      : '';
  const text =
    el('text', { class: 'tk-gauge-number', x: cx, y: cy - radius * 0.32, 'text-anchor': 'middle' }, esc(fmt(value))) +
    (label ? el('text', { class: 'tk-center-label', x: cx, y: cy - radius * 0.32 + 22, 'text-anchor': 'middle' }, esc(label)) : '');
  const ends =
    el('text', { class: 'tk-tick', x: cx - mid, y: cy + 18, 'text-anchor': 'middle' }, esc(fmt(min))) +
    el('text', { class: 'tk-tick', x: cx + mid, y: cy + 18, 'text-anchor': 'middle' }, esc(fmt(max)));
  return track + fill + text + ends;
}
