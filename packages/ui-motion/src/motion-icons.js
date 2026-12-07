// @ts-check
/*! Tupik UI Motion: traço dos ícones desenhados (svg.motion-icon-draw). O destroy() devolve o que havia. */
/** @typedef {import('./motion-types.js').MotionApi} MotionApi */
/** @typedef {import('./motion-types.js').MotionContext} MotionContext */

(() => {
  const motion = /** @type {MotionApi | undefined} */ (/** @type {any} */ (globalThis).TupikMotion);
  if (!motion) return;

  /**
   * Traço exato nos ícones com formas no documento: pathLength="1" em cada forma desenhada.
   * Formas de <defs>, <mask> e <clipPath> não aparecem como traço e ficam como estão.
   * @param {MotionContext} ctx
   */
  const drawIcons = (ctx) => {
    if (ctx.reduced) return;
    for (const svg of ctx.root.querySelectorAll('svg.motion-icon-draw:not([data-motion-draw])')) {
      const shapes = [...svg.querySelectorAll('path, line, polyline, polygon, circle, ellipse, rect')].filter(
        (shape) => !shape.closest('defs, mask, clipPath'),
      );
      if (shapes.length === 0) continue; // <use>: as formas estão no sprite, fica o comprimento aproximado do CSS
      // O pathLength do autor volta no destroy().
      const before = shapes.map((shape) => shape.getAttribute('pathLength'));
      for (const shape of shapes) shape.setAttribute('pathLength', '1');
      svg.setAttribute('data-motion-draw', '');
      ctx.cleanups.push(() => {
        shapes.forEach((shape, i) => {
          const value = before[i];
          if (value == null) shape.removeAttribute('pathLength');
          else shape.setAttribute('pathLength', value);
        });
        svg.removeAttribute('data-motion-draw');
      });
    }
  };

  motion.use(drawIcons);
})();
