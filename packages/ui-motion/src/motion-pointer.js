// @ts-check
/*! Tupik UI Motion: holofote, borda que brilha e botão magnético. Um só par de ouvintes de ponteiro,
    delegado no document e ligado só quando a página tem algum desses elementos. O script só grava
    variáveis CSS (no máximo uma vez por quadro); o desenho fica no CSS. */
/** @typedef {import('./motion.js').MotionApi} MotionApi */
/** @typedef {import('./motion.js').MotionContext} MotionContext */

(() => {
  const motion = /** @type {MotionApi | undefined} */ (/** @type {any} */ (globalThis).TupikMotion);
  if (!motion) return;

  const LIGHT = '.motion-spotlight, .motion-glow';
  const MAGNET = '.motion-magnetic';

  /**
   * Deslocamento do ímã: fração `strength` da distância do ponteiro ao centro, limitada a `max` px por eixo.
   * @param {{ left: number, top: number, width: number, height: number }} rect
   * @param {number} x
   * @param {number} y
   * @param {number} strength
   * @param {number} max
   * @returns {{ x: number, y: number }}
   */
  const magnetOffset = (rect, x, y, strength, max) => {
    /** @param {number} n */
    const clamp = (n) => Math.max(-max, Math.min(max, n));
    return {
      x: clamp((x - rect.left - rect.width / 2) * strength),
      y: clamp((y - rect.top - rect.height / 2) * strength),
    };
  };

  /**
   * O elemento e os ancestrais que casam com o seletor, do mais interno ao mais externo.
   * @param {Element} el
   * @param {string} selector
   * @returns {HTMLElement[]}
   */
  const matching = (el, selector) => {
    /** @type {HTMLElement[]} */
    const out = [];
    for (let node = el.closest(selector); node; node = node.parentElement?.closest(selector) ?? null) {
      if (node instanceof HTMLElement) out.push(node);
    }
    return out;
  };

  /** Elementos com o ponteiro em cima (data-pointer). @type {Set<HTMLElement>} */
  let active = new Set();
  /** @type {{ target: Element, x: number, y: number } | null} */
  let last = null;
  let frame = 0;
  let users = 0;

  /** @param {HTMLElement} el */
  const release = (el) => {
    el.removeAttribute('data-pointer');
    el.style.removeProperty('--motion-magnetic-x');
    el.style.removeProperty('--motion-magnetic-y');
  };

  const releaseAll = () => {
    for (const el of active) release(el);
    active = new Set();
  };

  // Lê todas as caixas primeiro e só depois grava: nenhuma gravação força layout no meio do quadro.
  const flush = () => {
    frame = 0;
    if (!last) return;
    const { target, x, y } = last;
    const lights = matching(target, LIGHT);
    const magnets = matching(target, MAGNET);
    const next = new Set([...lights, ...magnets]);
    for (const el of active) if (!next.has(el)) release(el);
    const rects = new Map([...next].map((el) => [el, el.getBoundingClientRect()]));
    for (const [el, r] of rects) {
      if (lights.includes(el)) {
        el.style.setProperty('--motion-x', `${(x - r.left).toFixed(1)}px`);
        el.style.setProperty('--motion-y', `${(y - r.top).toFixed(1)}px`);
      }
      if (magnets.includes(el)) {
        const strength = Number.parseFloat(el.getAttribute('data-magnetic-strength') ?? '');
        const off = magnetOffset(r, x, y, Number.isFinite(strength) ? strength : 0.3, 16);
        el.style.setProperty('--motion-magnetic-x', `${off.x.toFixed(1)}px`);
        el.style.setProperty('--motion-magnetic-y', `${off.y.toFixed(1)}px`);
      }
      el.setAttribute('data-pointer', '');
    }
    active = next;
  };

  /** @param {PointerEvent} e */
  const move = (e) => {
    if (e.pointerType === 'touch' || !(e.target instanceof Element)) return;
    last = { target: e.target, x: e.clientX, y: e.clientY };
    if (!frame) frame = requestAnimationFrame(flush);
  };

  /** Ponteiro saiu da janela: tudo volta ao repouso. @param {PointerEvent} e */
  const out = (e) => {
    if (e.relatedTarget) return;
    last = null;
    releaseAll();
  };

  motion.use((/** @type {MotionContext} */ ctx) => {
    if (ctx.reduced || !ctx.finePointer || !ctx.root.querySelector(`${LIGHT}, ${MAGNET}`)) return;
    users += 1;
    if (users === 1) {
      document.addEventListener('pointermove', move, { passive: true });
      document.addEventListener('pointerout', out, { passive: true });
    }
    ctx.cleanups.push(() => {
      users -= 1;
      if (users > 0) return;
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerout', out);
      cancelAnimationFrame(frame);
      frame = 0;
      last = null;
      releaseAll();
    });
  });

  Object.assign(motion, { magnetOffset });
})();
