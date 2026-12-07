// @ts-check
/*! Tupik UI Motion: odômetro, indicador deslizante (abas e segmentado) e traço dos ícones.
    Mesmo esquema do resto: só prepara o que existe em `root` e o destroy() desfaz. */
/** @typedef {import('./motion.js').MotionApi} MotionApi */
/** @typedef {import('./motion.js').MotionContext} MotionContext */

(() => {
  const motion = /** @type {MotionApi | undefined} */ (/** @type {any} */ (globalThis).TupikMotion);
  if (!motion) return;

  /** @typedef {{ digit: number } | { char: string }} OdometerCell */

  /**
   * Divide o texto formatado em casas: cada dígito vira uma roda, o resto (separador, prefixo) fica fixo.
   * @param {string} text
   * @returns {OdometerCell[]}
   */
  const odometerCells = (text) => Array.from(text, (ch) => (/\d/.test(ch) ? { digit: Number(ch) } : { char: ch }));

  const REEL = Array.from({ length: 10 }, (_, d) => String(d));

  /** @param {string} className @param {string} [text] */
  const span = (className, text = '') => {
    const el = document.createElement('span');
    if (className) el.className = className;
    el.textContent = text;
    return el;
  };

  /**
   * Rodas em zero para a forma do texto: dígito vira roda (0 a 9), o resto fica fixo.
   * --p conta as casas da direita para a esquerda (atraso da roda).
   * @param {OdometerCell[]} cells
   * @param {string} shape
   */
  const buildWheels = (cells, shape) => {
    const view = span('motion-odometer-view');
    view.setAttribute('aria-hidden', 'true');
    view.dataset['shape'] = shape;
    let place = cells.filter((c) => 'digit' in c).length;
    for (const cell of cells) {
      if ('char' in cell) {
        view.append(span('motion-odometer-char', cell.char));
        continue;
      }
      place -= 1;
      const wheel = span('motion-odometer-digit');
      wheel.style.setProperty('--p', String(place));
      const reel = span('motion-odometer-reel');
      reel.append(...REEL.map((d) => span('', d)));
      wheel.append(reel);
      view.append(wheel);
    }
    return view;
  };

  /**
   * Gira as rodas até `text`. Reaproveita as rodas quando os caracteres fixos não mudam de lugar;
   * senão remonta em zero e gira dali. O texto real fica num span para leitores de tela.
   * @param {HTMLElement} el
   * @param {string} text
   */
  const renderOdometer = (el, text) => {
    const cells = odometerCells(text);
    const shape = cells.map((c) => ('char' in c ? c.char : '#')).join('');
    const current = el.querySelector(':scope > .motion-odometer-view');
    const view = current instanceof HTMLElement && current.dataset['shape'] === shape ? current : buildWheels(cells, shape);
    if (view !== current) {
      el.replaceChildren(span('motion-odometer-text'), view);
      void view.offsetWidth; // a roda nasce no zero antes de girar
    }
    const label = el.querySelector(':scope > .motion-odometer-text');
    if (label) label.textContent = text;
    const wheels = view.querySelectorAll('.motion-odometer-digit');
    let i = 0;
    for (const cell of cells) {
      if (!('digit' in cell)) continue;
      const wheel = wheels[i];
      if (wheel instanceof HTMLElement) wheel.style.setProperty('--d', String(cell.digit));
      i += 1;
    }
  };

  /** @param {MotionContext} ctx */
  const odometers = (ctx) => {
    const els = [...ctx.root.querySelectorAll('[data-odometer]:not([data-odometer-ready])')];
    if (els.length === 0) return;
    /** @param {HTMLElement} el */
    const textOf = (el) => {
      const value = Number.parseFloat(el.getAttribute('data-odometer') ?? '');
      return Number.isFinite(value) ? ctx.countFormatter(el)(value) : null;
    };
    const mo = new MutationObserver((records) => {
      for (const { target } of records) {
        const text = target instanceof HTMLElement && target.classList.contains('is-visible') ? textOf(target) : null;
        if (text !== null && target instanceof HTMLElement) renderOdometer(target, text);
      }
    });
    for (const el of els) {
      const text = el instanceof HTMLElement ? textOf(el) : null;
      if (!(el instanceof HTMLElement) || text === null) continue;
      el.setAttribute('data-odometer-ready', '');
      renderOdometer(el, ctx.reduced ? text : text.replace(/\d/g, '0'));
      // Ao aparecer, lê o valor da hora: o atributo pode ter mudado enquanto estava fora da tela.
      ctx.watch(el, () => renderOdometer(el, textOf(el) ?? text));
      mo.observe(el, { attributeFilter: ['data-odometer'] });
      ctx.cleanups.push(() => {
        el.textContent = textOf(el) ?? text;
        el.removeAttribute('data-odometer-ready');
      });
    }
    ctx.cleanups.push(() => mo.disconnect());
  };

  const SELECTED = ':scope > [aria-selected="true"], :scope > [aria-pressed="true"], :scope > label:has(> input:checked)';

  /** @param {MotionContext} ctx */
  const indicators = (ctx) => {
    const boxes = [...ctx.root.querySelectorAll('.motion-indicator:not([data-indicator])')];
    // Com movimento reduzido fica o estilo de seleção do próprio componente, sem deslizar.
    if (ctx.reduced || boxes.length === 0) return;
    /** @type {Set<HTMLElement>} */
    const dirty = new Set();
    /** @param {HTMLElement} box */
    const measure = (box) => {
      const item = box.querySelector(SELECTED);
      if (!(item instanceof HTMLElement)) return box.removeAttribute('data-indicator');
      const values = { x: item.offsetLeft, y: item.offsetTop, w: item.offsetWidth, h: item.offsetHeight };
      for (const [key, value] of Object.entries(values)) box.style.setProperty(`--motion-indicator-${key}`, `${value}px`);
      if (box.hasAttribute('data-indicator')) return;
      box.setAttribute('data-indicator', ''); // primeira posição sem deslizar
      ctx.schedule(() => box.setAttribute('data-indicator', 'live'));
    };
    const flush = () => {
      for (const box of dirty) measure(box);
      dirty.clear();
    };
    /** Mede no próximo quadro, uma vez por caixa. @param {Node} node */
    const queue = (node) => {
      const box = node instanceof Element ? node.closest('.motion-indicator') : null;
      if (!(box instanceof HTMLElement)) return;
      if (dirty.size === 0) ctx.schedule(flush);
      dirty.add(box);
    };
    const mo = new MutationObserver((records) => records.forEach((r) => queue(r.target)));
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver((entries) => entries.forEach((e) => queue(e.target)));
    /** @param {Event} e */
    const change = (e) => e.target instanceof Node && queue(e.target);
    for (const box of boxes) {
      if (!(box instanceof HTMLElement)) continue;
      measure(box);
      mo.observe(box, { subtree: true, attributeFilter: ['aria-selected', 'aria-pressed'] });
      box.addEventListener('change', change, { passive: true });
      for (const el of [box, ...box.children]) ro?.observe(el);
      ctx.cleanups.push(() => {
        box.removeEventListener('change', change);
        box.removeAttribute('data-indicator');
      });
    }
    ctx.cleanups.push(() => {
      mo.disconnect();
      ro?.disconnect();
    });
  };

  /** Traço exato nos ícones com formas no documento: pathLength="1" em cada forma. @param {MotionContext} ctx */
  const drawIcons = (ctx) => {
    if (ctx.reduced) return;
    for (const svg of ctx.root.querySelectorAll('svg.motion-icon-draw:not([data-motion-draw])')) {
      const shapes = [...svg.querySelectorAll('path, line, polyline, polygon, circle, ellipse, rect')];
      if (shapes.length === 0) continue; // <use>: as formas estão no sprite, fica o comprimento aproximado do CSS
      for (const shape of shapes) shape.setAttribute('pathLength', '1');
      svg.setAttribute('data-motion-draw', '');
      ctx.cleanups.push(() => {
        for (const shape of shapes) shape.removeAttribute('pathLength');
        svg.removeAttribute('data-motion-draw');
      });
    }
  };

  motion.use((ctx) => {
    odometers(ctx);
    indicators(ctx);
    drawIcons(ctx);
  });

  Object.assign(motion, { odometerCells });
})();
