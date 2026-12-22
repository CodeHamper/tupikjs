// @ts-check
// Painéis que mudam de tamanho e carrossel. Usa field-helpers.js.

import { say, emit, setups } from './field-helpers.js';

// Divisor: <div class="resizable" data-resizable> com painel, .resizable-handle[role="separator"] e painel.
// O tamanho do primeiro painel é --pane, em % do contêiner.
setups.push(['[data-resizable]', (box) => {
  const handle = box.querySelector(':scope > .resizable-handle');
  if (!(handle instanceof HTMLElement)) return;
  const vertical = box.getAttribute('data-orientation') === 'vertical';
  /** @param {string} name @param {number} fallback */
  const limit = (name, fallback) => {
    const value = parseFloat(box.getAttribute(name) ?? '');
    return Number.isFinite(value) ? value : fallback;
  };
  const min = limit('data-min', 15);
  const max = limit('data-max', 85);
  const start = parseFloat(box.style.getPropertyValue('--pane')) || 50;
  let value = start;
  /** @param {number} next @param {boolean} [done] */
  const set = (next, done) => {
    value = Math.round(Math.min(max, Math.max(min, next)) * 10) / 10;
    box.style.setProperty('--pane', `${value}%`);
    handle.setAttribute('aria-valuenow', String(Math.round(value)));
    if (done) emit(box, 'tk:resize', { value });
  };
  handle.setAttribute('role', 'separator');
  handle.setAttribute('aria-orientation', vertical ? 'horizontal' : 'vertical');
  handle.setAttribute('aria-valuemin', String(min));
  handle.setAttribute('aria-valuemax', String(max));
  handle.tabIndex = 0;
  if (!handle.hasAttribute('aria-label') && !handle.hasAttribute('aria-labelledby')) handle.setAttribute('aria-label', say(box, 'Redimensionar painéis', 'Resize panels'));
  set(start);

  const rtl = () => !vertical && getComputedStyle(box).direction === 'rtl';
  handle.addEventListener('keydown', (e) => {
    const step = (e.shiftKey ? 10 : 2) * (rtl() ? -1 : 1);
    /** @type {Record<string, number>} */
    const moves = vertical
      ? { ArrowUp: value - step, ArrowDown: value + step, Home: min, End: max }
      : { ArrowLeft: value - step, ArrowRight: value + step, Home: min, End: max };
    const next = moves[e.key];
    if (next === undefined) return;
    e.preventDefault();
    set(next, true);
  });
  handle.addEventListener('dblclick', () => set(start, true));
  handle.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault(); // sem isso o arraste seleciona o texto dos painéis
    handle.focus();
    handle.setPointerCapture(e.pointerId);
    /** @param {PointerEvent} move */
    const drag = (move) => {
      const r = box.getBoundingClientRect();
      const at = vertical ? (move.clientY - r.top) / r.height : (move.clientX - r.left) / r.width;
      set((rtl() ? 1 - at : at) * 100);
    };
    const stop = () => {
      handle.removeEventListener('pointermove', drag);
      emit(box, 'tk:resize', { value });
    };
    handle.addEventListener('pointermove', drag);
    handle.addEventListener('lostpointercapture', stop, { once: true });
  });
}]);

// Carrossel: a faixa rola sozinha (scroll-snap); o script liga os botões e diz em que item está.
setups.push(['[data-carousel]', (box) => {
  const track = box.querySelector('.carousel-track');
  if (!(track instanceof HTMLElement)) return;
  const status = box.querySelector('.carousel-status');
  const buttons = [...box.querySelectorAll('[data-carousel-step]')];
  const slides = () => /** @type {HTMLElement[]} */ ([...track.children]);
  /** Distância de um item até o começo da faixa, já com o sentido da escrita. */
  /** @param {HTMLElement} slide */
  const offset = (slide) => Math.abs(slide.getBoundingClientRect().left - (slides()[0]?.getBoundingClientRect().left ?? 0));
  const scrolled = () => Math.abs(track.scrollLeft);
  const room = () => track.scrollWidth - track.clientWidth;
  const current = () => {
    const all = slides();
    if (room() > 1 && scrolled() >= room() - 1) return all.length - 1;
    let best = 0;
    all.forEach((slide, i) => {
      if (Math.abs(offset(slide) - scrolled()) < Math.abs(offset(/** @type {HTMLElement} */ (all[best])) - scrolled())) best = i;
    });
    return best;
  };
  const sync = () => {
    const total = slides().length;
    const text = `${current() + 1} ${say(box, 'de', 'of')} ${total}`;
    if (status && status.textContent !== text) status.textContent = text;
    for (const b of buttons) {
      const back = Number(b.getAttribute('data-carousel-step')) < 0;
      b.setAttribute('aria-disabled', String(back ? scrolled() <= 1 : scrolled() >= room() - 1));
    }
  };
  for (const b of buttons) {
    b.addEventListener('click', () => {
      if (b.getAttribute('aria-disabled') === 'true') return;
      const all = slides();
      const back = Number(b.getAttribute('data-carousel-step')) < 0;
      // O próximo item que ainda não começa na borda: vale também depois de rolar com o dedo.
      const next = back ? all.filter((s) => offset(s) < scrolled() - 1).pop() : all.find((s) => offset(s) > scrolled() + 1);
      if (next) track.scrollTo({ left: offset(next) * (getComputedStyle(track).direction === 'rtl' ? -1 : 1), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    });
  }
  let queued = false;
  const queue = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      sync();
    });
  };
  track.addEventListener('scroll', queue, { passive: true });
  if (typeof ResizeObserver === 'function') new ResizeObserver(queue).observe(track);
  sync();
}]);
