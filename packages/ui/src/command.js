// @ts-check
// Paleta de comandos, atalhos de teclado e filtro do combobox. Usa field-helpers.js.

import { doc, say, make, idOf, emit, setups, matchesQuery, parseHotkey } from './field-helpers.js';

/** O texto em que um item é procurado: o que aparece e as palavras extras de data-keywords. */
/** @param {Element} item */
const searchText = (item) => `${item.textContent} ${item.getAttribute('data-keywords') ?? ''}`;

// Paleta: <dialog class="modal command" data-command>. O foco fica no campo; o item ativo vai em aria-activedescendant.
setups.push(['[data-command]', (box) => {
  const input = box.querySelector('.command-input');
  const list = box.querySelector('[role="listbox"]');
  if (!(input instanceof HTMLInputElement) || !list) return;
  // "remote": quem filtra é a aplicação (busca no servidor); o script cuida só do teclado.
  const remote = box.getAttribute('data-command') === 'remote';
  const empty = box.querySelector('.command-empty');
  const status = make('p', { class: 'sr-only', role: 'status' });
  box.append(status);
  input.setAttribute('aria-expanded', 'true');
  input.setAttribute('aria-controls', idOf(list));
  const items = () => /** @type {HTMLElement[]} */ ([...list.querySelectorAll('[role="option"]')]);
  const enabled = () => items().filter((item) => !item.hidden && item.getAttribute('aria-disabled') !== 'true');
  /** @param {HTMLElement | undefined} active */
  const activate = (active) => {
    for (const item of items()) {
      item.tabIndex = -1;
      item.setAttribute('aria-selected', String(item === active));
    }
    if (active) {
      input.setAttribute('aria-activedescendant', idOf(active));
      active.scrollIntoView({ block: 'nearest' });
    } else input.removeAttribute('aria-activedescendant');
  };
  const filter = () => {
    if (!remote) {
      for (const item of items()) item.hidden = !matchesQuery(input.value, searchText(item));
      for (const group of list.querySelectorAll('[role="group"]')) {
        if (group instanceof HTMLElement) group.hidden = !items().some((item) => !item.hidden && group.contains(item));
      }
    }
    const count = items().filter((item) => !item.hidden).length;
    if (empty instanceof HTMLElement) empty.hidden = count > 0;
    status.textContent = input.value ? `${count} ${count === 1 ? say(box, 'resultado', 'result') : say(box, 'resultados', 'results')}` : '';
    activate(enabled()[0]);
  };
  input.addEventListener('input', filter);
  input.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    const all = enabled();
    const at = all.findIndex((item) => item.getAttribute('aria-selected') === 'true');
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      activate(all[e.key === 'ArrowDown' ? (at + 1) % all.length : (at < 1 ? all.length : at) - 1]);
    } else if (e.key === 'Enter') {
      // Enter nunca envia um formulário em volta; num link, o clique navega como sempre.
      e.preventDefault();
      all[at]?.click();
    }
  });
  list.addEventListener('click', (e) => {
    const item = e.target instanceof Element ? e.target.closest('[role="option"]') : null;
    if (!item) return;
    if (item.getAttribute('aria-disabled') === 'true') return e.preventDefault();
    if (box instanceof HTMLDialogElement) box.close();
    emit(box, 'tk:command', { value: item.getAttribute('data-value') ?? '', item });
  });
  // Fechada, a paleta volta ao começo para a próxima abertura.
  box.addEventListener('close', () => {
    input.value = '';
    filter();
  });
  filter();
}]);

// Combobox que filtra enquanto se digita: <div data-combobox data-combobox-filter>. Abrir, setas e escolha são do ui.js.
setups.push(['[data-combobox-filter]', (box) => {
  const input = box.querySelector('input[role="combobox"]');
  const list = box.querySelector('[role="listbox"]');
  if (!(input instanceof HTMLInputElement) || !(list instanceof HTMLElement)) return;
  /** @param {string} query */
  const filter = (query) => {
    let count = 0;
    for (const option of list.querySelectorAll('[role="option"]')) {
      if (!(option instanceof HTMLElement)) continue;
      option.hidden = !matchesQuery(query, searchText(option));
      option.setAttribute('aria-selected', 'false');
      if (!option.hidden) count++;
    }
    input.removeAttribute('aria-activedescendant');
    list.hidden = count === 0;
    input.setAttribute('aria-expanded', String(count > 0));
  };
  input.addEventListener('input', () => filter(input.value));
  // Escolhida uma opção (change), a lista inteira volta para a próxima abertura; quem a fecha é o ui.js.
  input.addEventListener('change', () => {
    for (const option of list.querySelectorAll('[role="option"]')) if (option instanceof HTMLElement) option.hidden = false;
  });
}]);

// Atalho: data-hotkey="mod+k" em um botão, link ou campo. "mod" é Cmd no Mac e Ctrl nos outros.
const mac = /mac|iphone|ipad/i.test(typeof navigator === 'undefined' ? '' : navigator.platform);
setups.push(['[data-hotkey]', (el) => {
  const hotkey = parseHotkey(el.getAttribute('data-hotkey') ?? '');
  if (!hotkey) return;
  const key = hotkey.key.toUpperCase();
  const names = [hotkey.mod && (mac ? 'Meta' : 'Control'), hotkey.alt && 'Alt', hotkey.shift && 'Shift', key];
  el.setAttribute('aria-keyshortcuts', names.filter(Boolean).join('+'));
  const kbd = el.querySelector('kbd');
  if (kbd) kbd.textContent = [hotkey.mod && (mac ? '⌘' : 'Ctrl'), hotkey.alt && (mac ? '⌥' : 'Alt'), hotkey.shift && 'Shift', key].filter(Boolean).join(' ');
}]);
doc.addEventListener('keydown', (e) => {
  if (e.isComposing || e.repeat || !(e.ctrlKey || e.metaKey || e.altKey)) return;
  // Com Alt o Mac troca a letra digitada (⌥N vira ˜), então aí vale também a posição da tecla.
  for (const el of doc.querySelectorAll('[data-hotkey]')) {
    const hotkey = parseHotkey(el.getAttribute('data-hotkey') ?? '');
    if (!(el instanceof HTMLElement) || !hotkey || (e.key.toLowerCase() !== hotkey.key && !(e.altKey && e.code === `Key${hotkey.key.toUpperCase()}`))) continue;
    if (e.altKey !== hotkey.alt || e.shiftKey !== hotkey.shift || (mac ? e.metaKey : e.ctrlKey) !== hotkey.mod || (mac ? e.ctrlKey : e.metaKey)) continue;
    // Fora da tela (o botão só do celular, por exemplo): o atalho é do outro elemento que o declara.
    if (el.getClientRects().length === 0) continue;
    e.preventDefault();
    const target = doc.getElementById(el.getAttribute('data-open') ?? '');
    const modal = doc.querySelector('dialog:modal');
    // O mesmo atalho fecha o que abriu; com outro modal aberto, a página por trás está inerte.
    if (target instanceof HTMLDialogElement && target.open) target.close();
    else if (modal && !modal.contains(el)) return;
    else if (el.matches('input, textarea, select')) el.focus();
    else el.click();
    return;
  }
});
