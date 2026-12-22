// @ts-check
// Campo de data: o <input type="date"> nativo guarda o valor (AAAA-MM-DD), aceita digitação e valida min/max;
// o script acrescenta um botão e um calendário no lugar do seletor do navegador. Usa field-helpers.js.

import { doc, say, langOf, make, idOf, changed, setups, addDays, addMonths, weekday, monthGrid, clampDate } from './field-helpers.js';

/** Hoje no fuso da pessoa. */
const todayIso = () => {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

setups.push(['[data-date-field]', (box) => {
  const input = box.querySelector('input[type="date"]');
  // Sem a API de popover fica o seletor do navegador.
  if (!(input instanceof HTMLInputElement) || typeof box.showPopover !== 'function') return;
  const lang = langOf(box);
  const weekStart = Number(box.getAttribute('data-week-start')) || 0;
  const offDays = (box.getAttribute('data-disabled-days') ?? '').split(/[\s,]+/).filter(Boolean).map(Number);
  const offDates = (box.getAttribute('data-disabled-dates') ?? '').split(/[\s,]+/);
  /** @param {string} iso */
  const isOff = (iso) => offDays.includes(weekday(iso)) || offDates.includes(iso);
  /** @param {string} iso */
  const clamp = (iso) => clampDate(iso, input.min || '0001-01-01', input.max || '9999-12-31');
  /** @param {string} iso */
  const isBlocked = (iso) => isOff(iso) || clamp(iso) !== iso;
  /** @param {string} iso @param {Intl.DateTimeFormatOptions} options */
  const format = (iso, options) => new Intl.DateTimeFormat(lang, { timeZone: 'UTC', ...options }).format(new Date(`${iso}T00:00:00Z`));

  const name = [say(box, 'Escolher data', 'Choose date'), input.labels?.[0]?.textContent?.trim() ?? input.getAttribute('aria-label')].filter(Boolean).join(': ');
  const button = /** @type {HTMLButtonElement} */ (make('button', { type: 'button', class: 'date-field-button', 'aria-haspopup': 'dialog', 'aria-expanded': 'false', 'aria-label': name }));
  const panel = make('div', { class: 'calendar', popover: 'auto', role: 'dialog', tabindex: '-1', 'aria-label': name });
  const header = make('div', { class: 'calendar-header' });
  const title = make('p', { class: 'calendar-title', 'aria-live': 'polite' });
  /** @param {number} dir @param {string} label */
  const nav = (dir, label) => {
    const b = make('button', { type: 'button', class: 'calendar-nav', 'data-dir': String(dir), 'aria-label': label });
    b.addEventListener('click', () => show(addMonths(cursor, dir), false));
    return b;
  };
  const grid = make('table', { class: 'calendar-grid', role: 'grid', 'aria-labelledby': idOf(title) });
  header.append(nav(-1, say(box, 'Mês anterior', 'Previous month')), title, nav(1, say(box, 'Próximo mês', 'Next month')));
  panel.append(header, grid);
  button.setAttribute('aria-controls', idOf(panel));
  box.append(button, panel);
  button.disabled = input.disabled;

  /** O dia com o foco do teclado; o mês mostrado é o dele. */
  let cursor = '';
  /** @param {string} iso @param {boolean} focus */
  const show = (iso, focus) => {
    cursor = clamp(iso);
    const today = todayIso();
    const text = format(cursor, { month: 'long', year: 'numeric' });
    if (title.textContent !== text) title.textContent = text;
    const head = make('tr');
    const weeks = monthGrid(cursor, weekStart);
    // 2023-01-01 foi um domingo: dá o nome de cada dia da semana.
    for (let i = 0; i < 7; i++) {
      const day = addDays('2023-01-01', (i + weekStart) % 7);
      const th = make('th', { scope: 'col', abbr: format(day, { weekday: 'long' }) });
      th.textContent = format(day, { weekday: 'narrow' });
      head.append(th);
    }
    /** @type {HTMLElement | null} */
    let active = null;
    grid.replaceChildren(head, ...weeks.map((week) => {
      const row = make('tr');
      for (const day of week) {
        const cell = make('td', { role: 'gridcell' });
        row.append(cell);
        if (!day) continue;
        cell.setAttribute('aria-selected', String(day === input.value));
        const b = make('button', { type: 'button', class: 'calendar-day', 'data-date': day, tabindex: day === cursor ? '0' : '-1', 'aria-label': format(day, { dateStyle: 'full' }) });
        b.textContent = String(Number(day.slice(8)));
        if (day === today) b.setAttribute('aria-current', 'date');
        if (isBlocked(day)) b.setAttribute('aria-disabled', 'true');
        if (day === cursor) active = b;
        cell.append(b);
      }
      return row;
    }));
    if (focus) /** @type {HTMLElement | null} */ (active)?.focus();
  };

  // Na camada do topo, o calendário não é cortado por modal nem por área com rolagem: a posição é conta do script.
  const place = () => {
    const field = box.getBoundingClientRect();
    const { offsetWidth: width, offsetHeight: height } = panel;
    const below = field.bottom + 6;
    const top = below + height > innerHeight && field.top - 6 - height >= 0 ? field.top - 6 - height : below;
    panel.style.top = `${top}px`;
    panel.style.left = `${Math.max(8, Math.min(field.left, innerWidth - width - 8))}px`;
  };
  panel.addEventListener('toggle', (e) => {
    const open = /** @type {ToggleEvent} */ (e).newState === 'open';
    button.setAttribute('aria-expanded', String(open));
    for (const [type, target] of /** @type {const} */ ([['scroll', doc], ['resize', window]])) {
      if (open) target.addEventListener(type, place, true);
      else target.removeEventListener(type, place, true);
    }
  });
  // Tab circula entre os botões de mês e o dia: o foco não vai para a página com o calendário aberto por cima dela.
  // O painel recebe foco (tabindex -1) para um clique numa área vazia não tirar o teclado daqui.
  panel.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return;
    e.preventDefault();
    const stops = /** @type {HTMLElement[]} */ ([...panel.querySelectorAll('.calendar-nav, [tabindex="0"]')]);
    const at = stops.findIndex((stop) => stop === doc.activeElement);
    stops[e.shiftKey ? (at < 1 ? stops.length : at) - 1 : (at + 1) % stops.length]?.focus();
  });
  /** O clique no botão com o calendário aberto já o fecha no pointerdown (popover auto): não reabre. */
  let wasOpen = false;
  button.addEventListener('pointerdown', () => { wasOpen = panel.matches(':popover-open'); });
  button.addEventListener('click', () => {
    const skip = wasOpen;
    wasOpen = false;
    if (skip || panel.matches(':popover-open')) return panel.hidePopover();
    if (input.readOnly || input.matches(':disabled')) return;
    show(input.value || todayIso(), false);
    panel.showPopover();
    place();
    show(cursor, true);
  });

  grid.addEventListener('click', (e) => {
    const day = e.target instanceof Element ? e.target.closest('.calendar-day') : null;
    const iso = day?.getAttribute('data-date');
    if (!iso || day?.getAttribute('aria-disabled') === 'true') return;
    if (input.value !== iso) {
      input.value = iso;
      changed(input);
    }
    panel.hidePopover();
    button.focus();
  });
  grid.addEventListener('keydown', (e) => {
    const rtl = getComputedStyle(box).direction === 'rtl' ? -1 : 1;
    const column = (weekday(cursor) - weekStart + 7) % 7;
    /** @type {Record<string, () => string>} */
    const moves = {
      ArrowLeft: () => addDays(cursor, -rtl),
      ArrowRight: () => addDays(cursor, rtl),
      ArrowUp: () => addDays(cursor, -7),
      ArrowDown: () => addDays(cursor, 7),
      Home: () => addDays(cursor, -column),
      End: () => addDays(cursor, 6 - column),
      PageUp: () => addMonths(cursor, e.shiftKey ? -12 : -1),
      PageDown: () => addMonths(cursor, e.shiftKey ? 12 : 1),
    };
    const move = moves[e.key];
    if (!move) return;
    e.preventDefault();
    show(move(), true);
  });

  // Dia bloqueado digitado à mão: o campo fica inválido como qualquer outro erro nativo.
  let flagged = false;
  const validate = () => {
    const off = input.value !== '' && isOff(input.value);
    if (off || flagged) input.setCustomValidity(off ? say(box, 'Esta data não está disponível.', 'This date is not available.') : '');
    flagged = off;
  };
  input.addEventListener('input', validate);
  validate();
}]);
