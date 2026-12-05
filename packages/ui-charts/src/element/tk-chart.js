// @ts-check
/** <tk-chart> e <tk-sparkline>: gráficos SVG lidos da própria tabela (ou JSON) do elemento. */
import { renderChart } from '../render/index.js';
import { CHART_TYPES, formatOf, numberAttr, paletteOf, toHeight } from './attrs.js';
import { createAxisFormatter, createLabelFormatter, createNumberFormatter, resolveLocale } from '../lib/format.js';
import { describeChart, noDataText, noValueText, pickLang } from '../lib/i18n.js';
import { indexAt, indicesOf } from '../lib/hit.js';
import { anchorOf, createCursor, legendItems, moveCursor, toViewBox, tooltipContent } from './overlay.js';
import { announcementOf, buildLegend, createLiveRegion, createTooltip, fillTooltip, placeTooltip } from './tooltip.js';
import { readSource } from './read.js';

/** @typedef {import('../lib/types.js').ChartType} ChartType */
/** @typedef {import('../lib/types.js').ChartData} ChartData */
/** @typedef {import('../lib/types.js').Geometry} Geometry */
/** @typedef {import('./overlay.js').Cursor} Cursor */

/**
 * @typedef {object} Model
 * @property {ChartType} type
 * @property {ChartData} data
 * @property {Geometry | null} geometry
 * @property {(value: number) => string} fmt
 * @property {(value: number) => string} pctFmt
 * @property {(label: string) => string} labelLong
 * @property {Cursor | null} cursor
 * @property {string} noValue
 */

let uid = 0;

export class TkChart extends HTMLElement {
  /** @returns {string[]} */
  static get observedAttributes() {
    return ['type', 'layout', 'stacked', 'curve', 'format', 'currency', 'legend', 'height', 'label', 'min', 'max', 'value', 'values', 'colors', 'area'];
  }

  /** @type {Model | null} */
  #model = null;
  #active = -1;
  /** Variáveis --tk-chart-N que o atributo colors escreveu, para limpar quando ele muda. */
  #colorVars = new Set();
  #frame = 0;
  #width = 0;
  #view = document.createElement('div');
  #tooltip = createTooltip();
  #live = createLiveRegion();
  #resizer = new ResizeObserver(() => {
    if (Math.floor(this.clientWidth) !== this.#width) this.#schedule();
  });
  #mutations = new MutationObserver((records) => {
    if (records.some((record) => !isOwnRecord(record))) this.#schedule();
  });

  constructor() {
    super();
    this.#view.className = 'chart-view';
    this.#view.addEventListener('pointermove', (event) => this.#onPointer(event));
    this.#view.addEventListener('pointerleave', () => this.#onLeave());
    this.#view.addEventListener('keydown', (event) => this.#onKey(event));
    this.#view.addEventListener('focusin', () => this.#onFocus());
    this.#view.addEventListener('focusout', () => this.#hide());
  }

  /** Tipo quando o atributo type falta. Subclasses trocam este valor. @returns {ChartType} */
  get defaultType() {
    return 'line';
  }

  /** @returns {ChartType} */
  get chartType() {
    return CHART_TYPES.find((name) => name === this.getAttribute('type')) ?? this.defaultType;
  }

  connectedCallback() {
    if (this.#view.parentNode !== this) this.append(this.#view, this.#tooltip, this.#live);
    this.#resizer.observe(this);
    this.#mutations.observe(this, { childList: true, subtree: true, characterData: true });
    this.#schedule();
  }

  disconnectedCallback() {
    this.#resizer.disconnect();
    this.#mutations.disconnect();
    cancelAnimationFrame(this.#frame);
    this.#frame = 0;
  }

  /**
   * @param {string} _name
   * @param {string | null} oldValue
   * @param {string | null} newValue
   */
  attributeChangedCallback(_name, oldValue, newValue) {
    if (oldValue !== newValue && this.isConnected) this.#schedule();
  }

  /** Agrupa as mudanças de um quadro: um único desenho por frame. */
  #schedule() {
    if (this.#frame !== 0 || !this.isConnected) return;
    this.#frame = requestAnimationFrame(() => {
      this.#frame = 0;
      this.#render();
    });
  }

  #render() {
    const type = this.chartType;
    const source = readSource(this, type);
    const width = Math.floor(this.clientWidth);
    this.#width = width;
    this.#applyColors();
    if (!source || width <= 0) {
      this.#model = null;
      this.#view.replaceChildren();
      this.#tooltip.hidden = true;
      this.querySelector(':scope > .chart-legend')?.remove();
      this.removeAttribute('data-drawn');
      return;
    }
    const { data, caption } = source;
    const locale = resolveLocale(document.documentElement.lang || navigator.language);
    const lang = pickLang(document.documentElement.lang || navigator.language);
    const format = formatOf(this.getAttribute('format'));
    const currency = this.getAttribute('currency') ?? 'USD';
    const fmt = createNumberFormatter(locale, { format, currency });
    const pctFmt = createNumberFormatter(locale, { format: 'percent', currency, digits: 1 });
    const labelLong = createLabelFormatter(locale, data.labels, true);
    const min = numberAttr(this, 'min', 0);
    const max = numberAttr(this, 'max', 100);
    const focused = this.#svg() !== null && document.activeElement === this.#svg();

    const { svg: markup, geometry } = renderChart({
      type,
      width,
      height: toHeight(this.getAttribute('height'), type),
      data,
      horizontal: this.getAttribute('layout') === 'horizontal',
      stacked: this.hasAttribute('stacked'),
      curve: this.getAttribute('curve') === 'linear' ? 'linear' : 'smooth',
      filled: this.hasAttribute('area'),
      fmt,
      axisFmt: createAxisFormatter(locale, { format, currency }),
      labelFmt: createLabelFormatter(locale, data.labels, false),
      pctFmt,
      min,
      max,
      label: this.getAttribute('label') ?? '',
      id: `tk-chart-${++uid}`,
      animate: !this.hasAttribute('data-drawn'),
      emptyText: noDataText(lang),
    });
    this.#view.innerHTML = markup;
    const svg = this.#svg();
    if (!svg) return;

    const summary = describeChart({ type, data, lang, fmt, pctFmt, labelFmt: (label) => labelLong(label), max });
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-roledescription', 'chart');
    svg.setAttribute('aria-label', this.getAttribute('aria-label') ?? [caption, summary].filter(Boolean).join('. '));
    if (geometry) svg.setAttribute('tabindex', '0');

    const cursor = geometry?.kind === 'cartesian' && geometry.markers.length > 0 ? createCursor(data.series.length) : null;
    if (cursor) svg.append(cursor.group);
    this.#model = { type, data, geometry, fmt, pctFmt, labelLong, cursor, noValue: noValueText(lang) };
    this.#active = -1;
    if (focused && geometry) svg.focus({ preventScroll: true });
    this.setAttribute('data-drawn', '');
    this.#renderLegend();
  }

  #renderLegend() {
    this.querySelector(':scope > .chart-legend')?.remove();
    const model = this.#model;
    if (!model || this.getAttribute('legend') === 'none') return;
    const items = legendItems(model);
    if (items.length > 0) this.append(buildLegend(items));
  }

  /** Cores das séries pelo atributo colors: nomes da paleta do tema, na ordem das séries. */
  #applyColors() {
    const names = (this.getAttribute('colors') ?? '').trim().split(/\s+/).filter(Boolean);
    for (const name of this.#colorVars) this.style.removeProperty(name);
    this.#colorVars.clear();
    names.slice(0, 8).forEach((name, i) => {
      const palette = paletteOf(name);
      if (!palette) return;
      const prop = `--tk-chart-${i + 1}`;
      this.style.setProperty(prop, `var(--tk-chart-${palette})`);
      this.#colorVars.add(prop);
    });
  }

  /** @returns {SVGSVGElement | null} */
  #svg() {
    return this.#view.querySelector('svg');
  }

  /** @param {PointerEvent} event */
  #onPointer(event) {
    const model = this.#model;
    const svg = this.#svg();
    if (!model?.geometry || !svg) return;
    const point = toViewBox(svg, event.clientX, event.clientY);
    this.#show(indexAt(model.geometry, point.x, point.y));
  }

  #onLeave() {
    if (document.activeElement === this.#svg() && this.#active >= 0) return;
    this.#hide();
  }

  #onFocus() {
    const model = this.#model;
    if (!model?.geometry) return;
    const order = indicesOf(model.geometry);
    if (this.#active >= 0) this.#show(this.#active);
    else this.#show(model.geometry.kind === 'cartesian' ? (order[order.length - 1] ?? -1) : (order[0] ?? -1));
    this.#announce();
  }

  /** Setas, Home e End percorrem os pontos (ou fatias); Escape esconde o tooltip. @param {KeyboardEvent} event */
  #onKey(event) {
    const model = this.#model;
    if (!model?.geometry) return;
    const order = indicesOf(model.geometry);
    const last = order.length - 1;
    const current = order.indexOf(this.#active);
    let target = current;
    switch (event.key) {
      case 'ArrowRight':
      case 'ArrowDown':
        target = current < 0 ? 0 : Math.min(last, current + 1);
        break;
      case 'ArrowLeft':
      case 'ArrowUp':
        target = current < 0 ? last : Math.max(0, current - 1);
        break;
      case 'Home':
        target = 0;
        break;
      case 'End':
        target = last;
        break;
      case 'Escape':
        this.#hide();
        return;
      default:
        return;
    }
    event.preventDefault();
    this.#show(order[target] ?? -1);
    this.#announce();
  }

  /**
   * Anuncia o ponto atual pela região viva. Só o teclado e o foco chamam isto: o ponteiro move o
   * tooltip sem anunciar, para não encher a fila de leitura.
   */
  #announce() {
    const model = this.#model;
    if (!model?.geometry || this.#active < 0) return;
    const content = tooltipContent({ ...model, geometry: model.geometry, noValue: model.noValue }, this.#active);
    this.#live.textContent = announcementOf(content.title, content.rows);
  }

  /** @param {number} index */
  #show(index) {
    const model = this.#model;
    const svg = this.#svg();
    if (!model?.geometry || !svg || index < 0) {
      this.#hide();
      return;
    }
    this.#active = index;
    svg.classList.add('is-hovering');
    for (const node of svg.querySelectorAll('.is-active')) node.classList.remove('is-active');
    for (const node of svg.querySelectorAll(`[data-i="${index}"]`)) node.classList.add('is-active');
    if (model.cursor && model.geometry.kind === 'cartesian') moveCursor(model.cursor, model.geometry, index);

    const anchor = anchorOf(model.geometry, index);
    if (!anchor) return;
    const content = tooltipContent({ ...model, geometry: model.geometry, noValue: model.noValue }, index);
    fillTooltip(this.#tooltip, content.title, content.rows);
    const svgBox = svg.getBoundingClientRect();
    const hostBox = this.getBoundingClientRect();
    const scale = svgBox.width / (svg.viewBox.baseVal.width || 1);
    placeTooltip(this.#tooltip, this.clientWidth, svgBox.left - hostBox.left + anchor.x * scale, svgBox.top - hostBox.top + anchor.y * scale);
  }

  #hide() {
    this.#active = -1;
    const svg = this.#svg();
    if (svg) {
      svg.classList.remove('is-hovering');
      for (const node of svg.querySelectorAll('.is-active')) node.classList.remove('is-active');
    }
    this.#tooltip.hidden = true;
    this.#live.textContent = '';
  }
}

/**
 * Nó criado pelo próprio gráfico (view, tooltip, legenda). Mudar esses nós não redesenha.
 * @param {Node} node
 */
function isOwnNode(node) {
  const element = node instanceof Element ? node : node.parentElement;
  return Boolean(element?.closest('.chart-view, .chart-tooltip, .chart-legend, .chart-live'));
}

/**
 * Registro de mutação que vem só do próprio gráfico (inserir a legenda no host, trocar o SVG).
 * Mudança na tabela ou nos dados do usuário devolve false e redesenha.
 * @param {MutationRecord} record
 */
function isOwnRecord(record) {
  const changed = [...record.addedNodes, ...record.removedNodes];
  if (changed.length === 0) return isOwnNode(record.target);
  return changed.every((node) => isOwnNode(node));
}

/** Minigráfico: mesmo elemento, tipo padrão sparkline e altura curta. */
export class TkSparkline extends TkChart {
  /** @returns {ChartType}
   * @override */
  get defaultType() {
    return 'sparkline';
  }
}
