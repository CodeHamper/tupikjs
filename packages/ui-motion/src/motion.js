// @ts-check
/*! Tupik UI Motion: entradas, stagger, contadores, texto por palavra, marquee e hover. Sem dependências.
    Idempotente: cada elemento é preparado uma vez (data-motion-ready). Funciona com defer ou no fim do body.
    Os outros arquivos de src/ (ponteiro, estado) entram no mesmo dist/motion.js e se registram com use(). */

/**
 * O que o init() entrega a cada extensão registrada com TupikMotion.use().
 * @typedef {object} MotionContext
 * @property {ParentNode} root raiz passada ao init()
 * @property {boolean} reduced prefers-reduced-motion: reduce
 * @property {boolean} finePointer (hover: hover) and (pointer: fine)
 * @property {(cb: (now: number) => void) => void} schedule quadro que o destroy() cancela
 * @property {(el: Element, run: () => void) => void} watch roda `run` quando o elemento aparece (marca .is-visible)
 * @property {(el: Element) => (value: number) => string} countFormatter texto com data-count-prefix/-suffix/-decimals e o idioma
 * @property {Array<() => void>} cleanups o destroy() roda cada uma
 */
/** @typedef {{ use: (plugin: (ctx: MotionContext) => void) => void }} MotionApi */

(() => {
  /** @typedef {{ destroy: () => void }} MotionHandle */

  // ------------------------------------------------------------ funções puras

  /**
   * Número formatado no idioma do elemento (Intl). Idioma inválido cai no padrão do navegador.
   * @param {number} value
   * @param {string | undefined} locale
   * @param {number} [decimals]
   * @returns {string}
   */
  const formatCount = (value, locale, decimals = 0) => {
    const options = { minimumFractionDigits: decimals, maximumFractionDigits: decimals };
    try {
      return new Intl.NumberFormat(locale, options).format(value);
    } catch {
      return new Intl.NumberFormat(undefined, options).format(value);
    }
  };

  /**
   * Valor do contador no instante `progress` (0 a 1), com desaceleração no fim (ease-out cúbico).
   * @param {number} progress
   * @param {number} target
   * @returns {number}
   */
  const countAt = (progress, target) => {
    const p = Math.min(1, Math.max(0, progress));
    return target * (1 - (1 - p) ** 3);
  };

  /**
   * Lê um atributo numérico em milissegundos. Vazio, negativo ou inválido vira o padrão.
   * @param {string | null} value
   * @param {number} fallback
   * @returns {number}
   */
  const readMs = (value, fallback) => {
    const n = Number.parseFloat(value ?? '');
    return Number.isFinite(n) && n >= 0 ? n : fallback;
  };

  /**
   * Divide um texto em palavras e espaços, sem perder os espaços.
   * @param {string} text
   * @returns {string[]}
   */
  const splitWords = (text) => text.split(/(\s+)/).filter((part) => part !== '');

  /**
   * Marca os filhos de um [data-stagger] com --i (0, 1, 2...) e com o efeito de entrada.
   * Devolve quantos foram marcados.
   * @param {{ children: ArrayLike<Element>, getAttribute: (name: string) => string | null, setAttribute: (name: string, value: string) => void, hasAttribute: (name: string) => boolean, style: CSSStyleDeclaration }} parent
   * @returns {number}
   */
  const prepareStagger = (parent) => {
    const attr = parent.getAttribute('data-stagger');
    const motion = attr && attr !== 'true' ? attr : 'fade-up';
    const step = parent.getAttribute('data-stagger-step');
    if (step !== null) parent.style.setProperty('--motion-stagger', `${readMs(step, 80)}ms`);
    let index = 0;
    for (const child of Array.from(parent.children)) {
      /** @type {HTMLElement} */ (child).style.setProperty('--i', String(index));
      if (!child.hasAttribute('data-motion')) child.setAttribute('data-motion', motion);
      index += 1;
    }
    return index;
  };

  // ------------------------------------------------------------------- DOM

  /** @param {Element} el */
  const localeOf = (el) => el.closest('[lang]')?.getAttribute('lang') || document.documentElement.lang || undefined;

  /** @returns {boolean} */
  const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /**
   * Troca cada palavra do texto por <span class="motion-word" style="--i">, mantendo a marcação interna
   * (<strong>, <a>, <em>): só os nós de texto são divididos.
   * @param {HTMLElement} el
   */
  const splitIntoWords = (el) => {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    /** @type {Text[]} */
    const texts = [];
    while (walker.nextNode()) texts.push(/** @type {Text} */ (walker.currentNode));
    let i = 0;
    for (const text of texts) {
      const fragment = document.createDocumentFragment();
      for (const part of splitWords(text.data)) {
        if (/^\s+$/.test(part)) {
          fragment.append(part);
          continue;
        }
        const span = document.createElement('span');
        span.className = 'motion-word';
        span.style.setProperty('--i', String(i));
        span.textContent = part;
        fragment.append(span);
        i += 1;
      }
      text.replaceWith(fragment);
    }
  };

  /**
   * Formatador do contador: prefixo, número no idioma do elemento e sufixo (data-count-*).
   * @param {Element} el
   * @returns {(value: number) => string}
   */
  const countFormatter = (el) => {
    const decimals = Math.min(6, Math.trunc(readMs(el.getAttribute('data-count-decimals'), 0)));
    const prefix = el.getAttribute('data-count-prefix') ?? '';
    const suffix = el.getAttribute('data-count-suffix') ?? '';
    const locale = localeOf(el);
    return (value) => prefix + formatCount(value, locale, decimals) + suffix;
  };

  /**
   * Prepara um contador: começa em 0 e, quando visível, conta até data-count-to.
   * `schedule` agenda cada quadro (para o destroy() poder cancelar) e `finish` mostra o valor final
   * sem animar, caso o contador seja desligado no meio da contagem.
   * @param {HTMLElement} el
   * @param {boolean} reduced
   * @param {(cb: (now: number) => void) => void} schedule
   * @returns {{ run: () => void, finish: () => void }} run roda ao aparecer
   */
  const setupCounter = (el, reduced, schedule) => {
    const noop = () => {};
    const target = Number.parseFloat(el.getAttribute('data-count-to') ?? '');
    if (!Number.isFinite(target)) return { run: noop, finish: noop };
    const duration = readMs(el.getAttribute('data-count-duration'), 1600);
    const text = countFormatter(el);
    /** @param {number} value */
    const show = (value) => {
      el.textContent = text(value);
    };
    if (reduced) {
      show(target);
      return { run: noop, finish: noop };
    }
    show(0);
    let done = false;
    const run = () => {
      const start = performance.now();
      /** @param {number} now */
      const tick = (now) => {
        const progress = (now - start) / duration;
        if (progress >= 1) {
          done = true;
          return show(target);
        }
        show(countAt(progress, target));
        schedule(tick);
      };
      schedule(tick);
    };
    const finish = () => {
      if (done) return;
      done = true;
      show(target);
    };
    return { run, finish };
  };

  /**
   * Liga tudo que estiver em `root`. Pode ser chamado de novo para conteúdo adicionado depois.
   * @param {ParentNode} [root]
   * @returns {MotionHandle}
   */
  const init = (root = document) => {
    document.documentElement.classList.add('tk-motion');
    const reduced = reducedMotion();
    const finePointer = typeof matchMedia === 'function' && matchMedia('(hover: hover) and (pointer: fine)').matches;
    /** @type {Array<() => void>} */
    const cleanups = [];
    // Quadros de contador agendados: o destroy() cancela os que ainda estão no ar.
    /** @type {Set<number>} */
    const frames = new Set();
    /** @param {(now: number) => void} cb */
    const schedule = (cb) => {
      const id = requestAnimationFrame((now) => {
        frames.delete(id);
        cb(now);
      });
      frames.add(id);
    };
    cleanups.push(() => {
      for (const id of frames) cancelAnimationFrame(id);
      frames.clear();
    });
    /** @type {Array<() => void>} */
    const finishers = [];
    /** @type {Element[]} */
    const marquees = [];

    /** @type {Map<Element, () => void>} */
    const onVisible = new Map();

    /**
     * Revela um elemento observado: marca, roda o efeito e para de observar.
     * @param {Element} el
     */
    const reveal = (el) => {
      el.classList.add('is-visible');
      onVisible.get(el)?.();
      onVisible.delete(el);
      io?.unobserve(el);
    };

    const io =
      typeof IntersectionObserver === 'undefined'
        ? null
        : new IntersectionObserver(
            (entries) => {
              for (const entry of entries) {
                // Elemento que passou do viewport sem nunca intersectar (página aberta por link
                // com âncora ou com a posição de scroll restaurada): a primeira entrada chega
                // com o retângulo inteiro acima da tela.
                const passed = !entry.isIntersecting && entry.boundingClientRect.bottom < 0;
                if (!entry.isIntersecting && !passed) continue;
                reveal(entry.target);
              }
            },
            { rootMargin: '0px 0px -8% 0px' },
          );
    cleanups.push(() => io?.disconnect());

    /** @param {Element} el @param {() => void} run */
    const watch = (el, run) => {
      if (!io) {
        el.classList.add('is-visible');
        run();
        return;
      }
      onVisible.set(el, run);
      io.observe(el);
    };

    // Um salto de scroll (link com âncora, tecla End, toque rápido, gesto) pode levar um elemento
    // de baixo da tela para cima dela sem nunca intersectar: nesse salto o IntersectionObserver
    // não entrega entrada nenhuma e o elemento ficaria invisível para sempre. Uma varredura
    // passiva, no máximo uma por quadro, revela o que já passou.
    let sweeping = false;
    const sweep = () => {
      sweeping = false;
      for (const el of onVisible.keys()) {
        if (el.getBoundingClientRect().bottom < 0) reveal(el);
      }
    };
    if (typeof window !== 'undefined') {
      const requestSweep = () => {
        if (sweeping) return;
        sweeping = true;
        schedule(() => sweep());
      };
      window.addEventListener('scroll', requestSweep, { passive: true });
      window.addEventListener('resize', requestSweep, { passive: true });
      cleanups.push(() => {
        window.removeEventListener('scroll', requestSweep);
        window.removeEventListener('resize', requestSweep);
      });
      requestSweep(); // a página pode abrir já rolada (link com âncora ou posição restaurada)
    }

    // Ocioso fora da tela: a faixa para quando sai da vista.
    const idle =
      typeof IntersectionObserver === 'undefined'
        ? null
        : new IntersectionObserver((entries) => {
            for (const entry of entries) entry.target.toggleAttribute('data-idle', !entry.isIntersecting);
          });
    cleanups.push(() => idle?.disconnect());

    for (const parent of root.querySelectorAll('[data-stagger]')) {
      if (parent instanceof HTMLElement && !parent.hasAttribute('data-motion-ready')) {
        prepareStagger(parent);
        parent.setAttribute('data-motion-ready', '');
      }
    }

    for (const el of root.querySelectorAll('[data-motion], [data-motion-text], [data-count-to]')) {
      if (!(el instanceof HTMLElement) || el.hasAttribute('data-motion-ready')) continue;
      el.setAttribute('data-motion-ready', '');
      const delay = el.getAttribute('data-motion-delay');
      if (delay !== null) el.style.setProperty('--motion-delay', `${readMs(delay, 0)}ms`);
      const duration = el.getAttribute('data-motion-duration');
      if (duration !== null) el.style.setProperty('--motion-duration', `${readMs(duration, 700)}ms`);
      if (el.hasAttribute('data-motion-text')) splitIntoWords(el);
      const counter = el.hasAttribute('data-count-to') ? setupCounter(el, reduced, schedule) : null;
      if (counter) finishers.push(counter.finish);
      watch(el, counter ? counter.run : () => {});
    }

    for (const m of root.querySelectorAll('.motion-marquee')) {
      const track = m.querySelector('.motion-marquee-track');
      if (!(track instanceof HTMLElement) || m.hasAttribute('data-ready')) continue;
      for (const item of Array.from(track.children)) {
        const copy = item.cloneNode(true);
        if (!(copy instanceof Element)) continue;
        copy.classList.add('motion-marquee-clone');
        copy.setAttribute('aria-hidden', 'true');
        // Fora da ordem de tab também: links e botões da cópia não recebem foco. Vale para <svg> também.
        copy.setAttribute('inert', '');
        for (const node of [copy, ...copy.querySelectorAll('[id]')]) node.removeAttribute('id');
        track.append(copy);
      }
      m.setAttribute('data-ready', '');
      marquees.push(m);
      idle?.observe(m);
    }

    if (!reduced && finePointer) {
      for (const el of root.querySelectorAll('.motion-tilt')) {
        if (!(el instanceof HTMLElement) || el.hasAttribute('data-motion-ready')) continue;
        el.setAttribute('data-motion-ready', '');
        /** @param {PointerEvent} e */
        const move = (e) => {
          const r = el.getBoundingClientRect();
          const x = (e.clientX - r.left) / r.width - 0.5;
          const y = (e.clientY - r.top) / r.height - 0.5;
          el.style.setProperty('--motion-ry', `${(x * 12).toFixed(2)}deg`);
          el.style.setProperty('--motion-rx', `${(-y * 10).toFixed(2)}deg`);
        };
        const leave = () => {
          el.style.removeProperty('--motion-rx');
          el.style.removeProperty('--motion-ry');
        };
        el.addEventListener('pointermove', move);
        el.addEventListener('pointerleave', leave);
        cleanups.push(() => {
          el.removeEventListener('pointermove', move);
          el.removeEventListener('pointerleave', leave);
          leave();
          el.removeAttribute('data-motion-ready');
        });
      }
    }

    cleanups.push(() => {
      for (const finish of finishers) finish();
      for (const m of marquees) {
        for (const clone of m.querySelectorAll('.motion-marquee-clone')) clone.remove();
        m.removeAttribute('data-ready');
      }
      onVisible.clear();
    });

    /** @type {MotionContext} */
    const ctx = { root, reduced, finePointer, schedule, watch, countFormatter, cleanups };
    for (const plugin of plugins) plugin(ctx);

    return {
      destroy: () => {
        for (const cleanup of cleanups) cleanup();
      },
    };
  };

  /** Extensões registradas pelos outros arquivos do dist/motion.js (ponteiro, estado). */
  /** @type {Array<(ctx: MotionContext) => void>} */
  const plugins = [];
  /** @type {MotionApi['use']} */
  const use = (plugin) => {
    plugins.push(plugin);
  };

  const api = { init, use, formatCount, countAt, readMs, splitWords, prepareStagger };
  /** @type {any} */ (globalThis).TupikMotion = api;

  // A primeira inicialização espera o resto do arquivo: as extensões se registram logo depois deste bloco.
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => init(), { once: true });
    else Promise.resolve().then(() => init());
  }
})();
