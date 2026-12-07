// @ts-check
// Liga os campos: os que já estão na página agora, os inseridos depois na primeira interação
// (foco, toque, arrastar) e todos de novo com document.dispatchEvent(new Event('tk:init')).

import { doc, setups, setupOnce } from './field-helpers.js';

const selectors = setups.map(([selector]) => selector).join(',');

/** @param {ParentNode} root */
const scan = (root) => {
  for (const [selector, fn] of setups) {
    for (const el of root.querySelectorAll(selector)) if (el instanceof HTMLElement) setupOnce(el, fn);
  }
};

/** Liga o componente tocado e os que o contêm (a faixa dupla em volta do input range, por exemplo). */
/** @param {Event} e */
const lazySetup = (e) => {
  let host = e.target instanceof Element ? e.target.closest(selectors) : null;
  while (host) {
    if (host instanceof HTMLElement) for (const [selector, fn] of setups) if (host.matches(selector)) setupOnce(host, fn);
    host = host.parentElement?.closest(selectors) ?? null;
  }
};

scan(doc);
for (const type of ['focusin', 'pointerdown', 'dragenter']) doc.addEventListener(type, lazySetup, true);
doc.addEventListener('tk:init', () => scan(doc));
