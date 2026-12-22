// @ts-check
// Árvore: <ul class="tree" data-tree> de listas aninhadas. Sem JS é uma lista comum, toda aberta; o script põe os
// papéis ARIA, recolhe e cuida do teclado. Usa field-helpers.js.

import { doc, idOf, emit, setups, fold } from './field-helpers.js';

setups.push(['[data-tree]', (tree) => {
  /** @param {Element} item */
  const rowOf = (item) => item.querySelector(':scope > .tree-item');
  /** @param {Element} item */
  const groupOf = (item) => item.querySelector(':scope > ul');
  const items = () => /** @type {HTMLElement[]} */ ([...tree.querySelectorAll('li')]);
  /** @param {Element} item */
  const parentOf = (item) => /** @type {HTMLElement | null | undefined} */ (item.parentElement?.closest('[role="treeitem"]'));
  /** Os itens à vista: nenhum acima deles está recolhido. */
  const visible = () => items().filter((item) => {
    for (let up = parentOf(item); up; up = parentOf(up)) if (up.getAttribute('aria-expanded') === 'false') return false;
    return true;
  });
  /** @param {HTMLElement} item */
  const setStop = (item) => {
    for (const other of items()) other.tabIndex = other === item ? 0 : -1;
  };
  /** Papéis e parada de foco; roda de novo a cada interação para aceitar itens carregados depois. */
  const sync = () => {
    tree.setAttribute('role', 'tree');
    for (const item of items()) {
      const row = rowOf(item);
      const group = groupOf(item);
      item.setAttribute('role', 'treeitem');
      // O nome é só o da linha: sem isso, o leitor de tela lê junto tudo o que está dentro da pasta.
      if (row) {
        item.setAttribute('aria-labelledby', idOf(row));
        if (row.matches('a, button')) row.setAttribute('tabindex', '-1');
      }
      group?.setAttribute('role', 'group');
      if (!item.hasAttribute('tabindex')) item.tabIndex = -1;
      if ((group || item.hasAttribute('data-expanded')) && !item.hasAttribute('aria-expanded')) {
        item.setAttribute('aria-expanded', String(item.getAttribute('data-expanded') !== 'false'));
      }
    }
    const shown = visible();
    if (!shown.some((item) => item.tabIndex === 0)) {
      const start = shown.find((item) => item.getAttribute('aria-selected') === 'true' || item.querySelector(':scope > [aria-current]')) ?? shown[0];
      if (start) setStop(start);
    }
  };
  /** @param {HTMLElement} item */
  const focus = (item) => {
    setStop(item);
    item.focus();
  };
  /** @param {HTMLElement} item @param {boolean} open */
  const toggle = (item, open) => {
    if (!item.hasAttribute('aria-expanded') || item.getAttribute('aria-expanded') === String(open)) return;
    item.setAttribute('aria-expanded', String(open));
    // Recolher com o foco lá dentro: o foco sobe para a pasta.
    if (!open && item !== doc.activeElement && item.contains(doc.activeElement)) focus(item);
    emit(item, 'tk:tree-toggle', { value: item.getAttribute('data-value') ?? '', expanded: open });
  };

  tree.addEventListener('click', (e) => {
    const row = e.target instanceof Element ? e.target.closest('.tree-item') : null;
    const item = row?.parentElement;
    if (!row || !item || !tree.contains(item)) return;
    sync();
    if (item.getAttribute('aria-disabled') === 'true') return e.preventDefault();
    focus(item);
    toggle(item, item.getAttribute('aria-expanded') !== 'true');
    if (row.matches('a')) return;
    for (const other of items()) other.removeAttribute('aria-selected');
    item.setAttribute('aria-selected', 'true');
    emit(item, 'tk:tree-select', { value: item.getAttribute('data-value') ?? '' });
  });

  let typed = '';
  let typedAt = 0;
  tree.addEventListener('keydown', (e) => {
    const item = e.target;
    if (!(item instanceof HTMLElement) || !item.matches('[role="treeitem"]') || e.ctrlKey || e.metaKey || e.altKey) return;
    sync();
    const shown = visible();
    const at = shown.indexOf(item);
    const expanded = item.getAttribute('aria-expanded');
    const rtl = getComputedStyle(tree).direction === 'rtl';
    const key = rtl && e.key === 'ArrowLeft' ? 'ArrowRight' : rtl && e.key === 'ArrowRight' ? 'ArrowLeft' : e.key;
    /** @type {HTMLElement | null | undefined} */
    let next;
    if (key === 'ArrowDown') next = shown[at + 1];
    else if (key === 'ArrowUp') next = shown[at - 1];
    else if (key === 'Home') next = shown[0];
    else if (key === 'End') next = shown[shown.length - 1];
    else if (key === 'ArrowRight') {
      if (expanded === 'false') toggle(item, true);
      else if (expanded === 'true') next = groupOf(item)?.querySelector('li');
    } else if (key === 'ArrowLeft') {
      if (expanded === 'true') toggle(item, false);
      else next = parentOf(item);
    } else if (key === 'Enter' || key === ' ') {
      const row = rowOf(item);
      if (row instanceof HTMLElement) row.click();
    } else if (key.length === 1) {
      // Letras: vai para o próximo item que começa com o que foi digitado em sequência.
      const now = Date.now();
      typed = now - typedAt < 600 ? typed + fold(key) : fold(key);
      typedAt = now;
      const from = typed.length > 1 ? at : at + 1;
      next = [...shown.slice(from), ...shown.slice(0, from)].find((other) => fold(rowOf(other)?.textContent?.trim() ?? '').startsWith(typed));
    } else return;
    e.preventDefault();
    if (next) focus(next);
  });
  sync();
}]);
