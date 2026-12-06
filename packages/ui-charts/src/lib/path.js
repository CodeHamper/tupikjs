// @ts-check
/** Caminhos SVG: linhas (lineares ou suaves), áreas, arcos e pizza. Funções puras, sem DOM. */
import { TAU } from './util.js';

/** @typedef {import('./types.js').Point} Point */

/**
 * Número curto para atributos (duas casas decimais).
 * @param {number} value
 */
export function num(value) {
  return String(Math.round(value * 100) / 100);
}

/**
 * Tangentes de Fritsch-Carlson: a curva suave não ultrapassa os pontos (sem ondas entre dados).
 * @param {Point[]} points x crescente
 * @returns {number[]}
 */
function tangents(points) {
  const n = points.length;
  /** @type {number[]} */
  const slopes = [];
  for (let i = 0; i < n - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    if (!a || !b) break;
    const dx = b.x - a.x;
    slopes.push(dx === 0 ? 0 : (b.y - a.y) / dx);
  }
  /** @type {number[]} */
  const m = Array.from({ length: n }, () => 0);
  m[0] = slopes[0] ?? 0;
  m[n - 1] = slopes[n - 2] ?? 0;
  for (let i = 1; i < n - 1; i++) {
    const before = slopes[i - 1] ?? 0;
    const after = slopes[i] ?? 0;
    m[i] = before * after <= 0 ? 0 : (before + after) / 2;
  }
  for (let i = 0; i < n - 1; i++) {
    const d = slopes[i] ?? 0;
    if (d === 0) {
      m[i] = 0;
      m[i + 1] = 0;
      continue;
    }
    const a = (m[i] ?? 0) / d;
    const b = (m[i + 1] ?? 0) / d;
    const s = a * a + b * b;
    if (s > 9) {
      const t = 3 / Math.sqrt(s);
      m[i] = t * a * d;
      m[i + 1] = t * b * d;
    }
  }
  return m;
}

/**
 * Divide uma lista em trechos contínuos: null quebra a sequência.
 * @template T
 * @param {(T | null)[]} items
 * @returns {T[][]}
 */
export function runs(items) {
  /** @type {T[][]} */
  const out = [];
  /** @type {T[] | null} */
  let current = null;
  for (const item of items) {
    if (item === null) {
      current = null;
      continue;
    }
    if (!current) {
      current = [];
      out.push(current);
    }
    current.push(item);
  }
  return out;
}

/**
 * Caminho de um trecho contínuo (sem null). Um ponto vira só "M"; dois pontos viram um segmento.
 * @param {Point[]} run
 * @param {'smooth' | 'linear'} curve
 */
function runPath(run, curve) {
  const first = run[0];
  if (!first) return '';
  if (curve === 'linear' || run.length < 2) {
    return run.map((p, i) => `${i === 0 ? 'M' : 'L'}${num(p.x)} ${num(p.y)}`).join('');
  }
  const m = tangents(run);
  let d = `M${num(first.x)} ${num(first.y)}`;
  for (let i = 0; i < run.length - 1; i++) {
    const a = run[i];
    const b = run[i + 1];
    if (!a || !b) break;
    const dx = (b.x - a.x) / 3;
    const c1y = a.y + (m[i] ?? 0) * dx;
    const c2y = b.y - (m[i + 1] ?? 0) * dx;
    d += `C${num(a.x + dx)} ${num(c1y)} ${num(b.x - dx)} ${num(c2y)} ${num(b.x)} ${num(b.y)}`;
  }
  return d;
}

/**
 * Linha por trechos (null vira buraco).
 * @param {(Point | null)[]} points
 * @param {'smooth' | 'linear'} curve
 */
export function linePath(points, curve) {
  return runs(points)
    .map((run) => runPath(run, curve))
    .join('');
}

/**
 * Área entre o topo e a base de cada ponto (base pode ser a série de baixo numa pilha).
 * @param {(Point | null)[]} top
 * @param {(Point | null)[]} bottom mesmo tamanho que top
 * @param {'smooth' | 'linear'} curve
 */
export function areaPath(top, bottom, curve) {
  const pairs = runs(top.map((p, i) => {
    const b = bottom[i] ?? null;
    return p && b ? { t: p, b } : null;
  }));
  return pairs
    .map((pair) => {
      const tops = pair.map((x) => x.t);
      const bottoms = pair.map((x) => x.b).reverse();
      return `${runPath(tops, curve)}${bottoms.map((p) => `L${num(p.x)} ${num(p.y)}`).join('')}Z`;
    })
    .join('');
}

/**
 * Ponto no círculo: ângulo em radianos, 0 aponta para a direita e cresce no sentido horário da tela.
 * @param {number} cx
 * @param {number} cy
 * @param {number} r
 * @param {number} angle
 * @returns {Point}
 */
export function polar(cx, cy, r, angle) {
  return { x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle) };
}

/**
 * Setor ou anel entre dois ângulos. rInner 0 gera fatia de pizza. Círculo inteiro vira dois arcos.
 * @param {number} cx
 * @param {number} cy
 * @param {number} rOuter
 * @param {number} rInner
 * @param {number} a0
 * @param {number} a1
 * @returns {string}
 */
export function arcPath(cx, cy, rOuter, rInner, a0, a1) {
  const span = a1 - a0;
  if (span <= 0 || rOuter <= 0) return '';
  if (span >= TAU - 1e-9) {
    const mid = a0 + Math.PI;
    return arcPath(cx, cy, rOuter, rInner, a0, mid) + arcPath(cx, cy, rOuter, rInner, mid, a1);
  }
  const large = span > Math.PI ? 1 : 0;
  const o0 = polar(cx, cy, rOuter, a0);
  const o1 = polar(cx, cy, rOuter, a1);
  let d = `M${num(o0.x)} ${num(o0.y)}A${num(rOuter)} ${num(rOuter)} 0 ${large} 1 ${num(o1.x)} ${num(o1.y)}`;
  if (rInner > 0) {
    const i1 = polar(cx, cy, rInner, a1);
    const i0 = polar(cx, cy, rInner, a0);
    d += `L${num(i1.x)} ${num(i1.y)}A${num(rInner)} ${num(rInner)} 0 ${large} 0 ${num(i0.x)} ${num(i0.y)}Z`;
  } else {
    d += `L${num(cx)} ${num(cy)}Z`;
  }
  return d;
}

/**
 * Arco sem preenchimento, pelo meio da espessura (para medidores com traço).
 * @param {number} cx
 * @param {number} cy
 * @param {number} r
 * @param {number} a0
 * @param {number} a1
 */
export function arcLine(cx, cy, r, a0, a1) {
  const span = a1 - a0;
  if (span <= 0 || r <= 0) return '';
  const p0 = polar(cx, cy, r, a0);
  const p1 = polar(cx, cy, r, a1);
  return `M${num(p0.x)} ${num(p0.y)}A${num(r)} ${num(r)} 0 ${span > Math.PI ? 1 : 0} 1 ${num(p1.x)} ${num(p1.y)}`;
}
