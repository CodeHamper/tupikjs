// The date field, command palette, tree, resizable panels and carousel, run on the minified bundle that people load.
import vm from 'node:vm';
import { describe, expect, it } from 'vitest';
import { buildScript, buildUi, minifyScript } from '../scripts/build.mjs';
import { runPage } from './mini-dom.mjs';

const script = await minifyScript(await buildScript());
const css = (await buildUi()).css;
const { addDays, addMonths, clampDate, fold, matchesQuery, monthGrid, parseHotkey } = await (async () => {
  globalThis.document ??= /** @type {any} */ ({ documentElement: { getAttribute: () => 'pt-BR' } });
  return import('../src/field-helpers.js');
})();
const page = (build, options) => runPage(script, build, options);

describe('bundle', () => {
  it('declares only TupikUI on the page, so its local names can be shortened', () => {
    const { globals, window } = page(() => []);
    expect(globals()).toEqual(['TupikUI']);
    expect(Object.keys(window.TupikUI).sort()).toEqual(['clearErrors', 'setErrors']);
    // const and let at the top level do not show up as properties; running the script twice would throw on them.
    expect(() => vm.runInContext(script, window)).not.toThrow();
  });
});

describe('date rules', () => {
  it('adds days and months across the ends of months and leap years', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2028-02-29', 12)).toBe('2029-02-28');
    expect(addMonths('2026-01-15', -1)).toBe('2025-12-15');
  });

  it('lays out the month in weeks, with empty cells outside it', () => {
    const december = monthGrid('2026-12-21', 0);
    expect(december).toHaveLength(5);
    expect(december[0]).toEqual(['', '', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05']);
    expect(december.flat().filter(Boolean)).toHaveLength(31);
    expect(monthGrid('2026-12-21', 1)[0]?.[1]).toBe('2026-12-01');
    // Fevereiro de 2026 começa num domingo e tem 28 dias: quatro semanas exatas.
    expect(monthGrid('2026-02-10', 0)).toHaveLength(4);
  });

  it('clamps between min and max, either of them optional', () => {
    expect(clampDate('2026-01-01', '2026-02-01', '')).toBe('2026-02-01');
    expect(clampDate('2026-05-01', '', '2026-04-30')).toBe('2026-04-30');
    expect(clampDate('2026-05-01', '', '')).toBe('2026-05-01');
  });
});

describe('search and shortcut rules', () => {
  it('ignores accents, case and word order', () => {
    expect(fold('São João')).toBe('sao joao');
    expect(matchesQuery('nova cob', 'Cobrança nova')).toBe(true);
    expect(matchesQuery('', 'qualquer')).toBe(true);
    expect(matchesQuery('nova multa', 'Cobrança nova')).toBe(false);
  });

  it('refuses a shortcut without Ctrl/Cmd or Alt', () => {
    expect(parseHotkey('mod+K')).toEqual({ key: 'k', mod: true, alt: false, shift: false });
    expect(parseHotkey('alt+shift+n')).toEqual({ key: 'n', mod: false, alt: true, shift: true });
    for (const text of ['/', 'k', 'shift+k', 'mod+', '']) expect(parseHotkey(text), text).toBeNull();
  });
});

describe('date field', () => {
  const field = (attrs = {}, box = {}) => (h) =>
    h('div', {}, h('label', { for: 'due' }, 'Vencimento'), h('div', { class: 'date-field', 'data-date-field': '', ...box }, h('input', { id: 'due', type: 'date', class: 'input', value: '2026-12-21', ...attrs })));
  const open = (p) => {
    p.$('.date-field-button').click();
    return p.document.activeElement;
  };

  it('adds a named button and opens on the chosen day', () => {
    const p = page(field());
    const button = p.$('.date-field-button');
    expect(button.getAttribute('aria-label')).toBe('Escolher data: Vencimento');
    expect(button.getAttribute('aria-expanded')).toBe('false');
    const day = open(p);
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(p.$('.calendar').getAttribute('role')).toBe('dialog');
    expect(day.getAttribute('data-date')).toBe('2026-12-21');
    expect(day.parentElement.getAttribute('aria-selected')).toBe('true');
    expect(p.$('.calendar-title').textContent).toBe('dezembro de 2026');
    expect(p.$$('.calendar-day').filter((d) => d.getAttribute('tabindex') === '0')).toEqual([day]);
  });

  it('writes dates in the closest language', () => {
    const p = page((h) => h('div', { lang: 'en' }, field()(h)));
    expect(open(p).getAttribute('aria-label')).toBe('Monday, December 21, 2026');
    expect(p.$('.date-field-button').getAttribute('aria-label')).toBe('Choose date: Vencimento');
  });

  it('moves with the keyboard and chooses the day', () => {
    const p = page(field());
    open(p);
    const at = () => p.document.activeElement.getAttribute('data-date');
    for (const [name, init, expected] of [
      ['ArrowRight', {}, '2026-12-22'], ['ArrowDown', {}, '2026-12-29'], ['ArrowDown', {}, '2027-01-05'], ['ArrowUp', {}, '2026-12-29'],
      ['Home', {}, '2026-12-27'], ['End', {}, '2027-01-02'], ['PageUp', {}, '2026-12-02'], ['PageDown', { shiftKey: true }, '2027-12-02'],
      ['PageUp', { shiftKey: true }, '2026-12-02'], ['ArrowLeft', {}, '2026-12-01'],
    ]) {
      expect(p.key(name, init).defaultPrevented, name).toBe(true);
      expect(at(), name).toBe(expected);
    }
    expect(p.key('a').defaultPrevented).toBe(false);
    p.document.activeElement.click();
    expect(p.$('input').value).toBe('2026-12-01');
    expect(p.events).toEqual([['change', undefined]]);
    expect(p.$('.calendar').popoverOpen).toBe(false);
    expect(p.document.activeElement).toBe(p.$('.date-field-button'));
  });

  it('keeps blocked days out of the field, in the grid and typed by hand', () => {
    const p = page(field({ min: '2026-12-10', max: '2026-12-28' }, { 'data-disabled-days': '0, 6', 'data-disabled-dates': '2026-12-25' }));
    open(p);
    const day = (iso) => p.$(`[data-date="${iso}"]`);
    for (const iso of ['2026-12-09', '2026-12-20', '2026-12-25', '2026-12-29']) expect(day(iso).getAttribute('aria-disabled'), iso).toBe('true');
    expect(day('2026-12-24').hasAttribute('aria-disabled')).toBe(false);
    day('2026-12-25').click();
    expect(p.$('input').value).toBe('2026-12-21');
    p.key('PageDown');
    expect(p.document.activeElement.getAttribute('data-date')).toBe('2026-12-28');
    p.type(p.$('input'), '2026-12-25');
    expect(p.$('input').validity).toBe('Esta data não está disponível.');
    p.type(p.$('input'), '2026-12-24');
    expect(p.$('input').validity).toBe('');
  });

  it('does not open for a disabled or read-only field, and a second click closes it', () => {
    for (const attrs of [{ disabled: '' }, { readonly: '' }]) {
      const p = page(field(attrs));
      p.$('.date-field-button').click();
      expect(p.$('.calendar').popoverOpen).not.toBe(true);
    }
    const p = page(field());
    open(p);
    // O navegador fecha o popover no pointerdown fora dele; o clique que vem depois não pode reabrir.
    p.fire(p.$('.date-field-button'), 'pointerdown', { bubbles: true, clientX: 0, clientY: 0 });
    p.$('.calendar').hidePopover();
    p.$('.date-field-button').click();
    expect(p.$('.calendar').popoverOpen).toBe(false);
  });

  it('keeps Tab and Shift+Tab inside the open calendar', () => {
    const p = page(field());
    const day = open(p);
    const [previous, next] = p.$$('.calendar-nav');
    const press = (init) => {
      expect(p.key('Tab', init).defaultPrevented).toBe(true);
      return p.document.activeElement;
    };
    expect([press(), press(), press()]).toEqual([previous, next, day]);
    expect([press({ shiftKey: true }), press({ shiftKey: true }), press({ shiftKey: true })]).toEqual([next, previous, day]);
    // The month buttons draw the days again: the stop is the day that exists now.
    next.focus();
    next.click();
    expect(press().getAttribute('data-date')).toBe('2027-01-21');
    // A click on an empty area focuses the panel itself, and Tab still goes to a control inside it.
    const panel = p.$('.calendar');
    expect(panel.getAttribute('tabindex')).toBe('-1');
    panel.focus();
    expect(press()).toBe(previous);
    panel.focus();
    expect(press({ shiftKey: true }).getAttribute('data-date')).toBe('2027-01-21');
    expect(panel.popoverOpen).toBe(true);
  });

  it('mirrors the side arrows from right to left', () => {
    const p = page(field(), { direction: 'rtl' });
    open(p);
    p.key('ArrowLeft');
    expect(p.document.activeElement.getAttribute('data-date')).toBe('2026-12-22');
  });
});

describe('command palette', () => {
  const palette = (command = '') => (h) => [
    h('button', { 'data-open': 'cmd', 'data-hotkey': 'mod+k' }, 'Buscar ', h('kbd', {}, 'Ctrl K')),
    h('input', { id: 'other', class: 'input' }),
    h('dialog', { class: 'modal command', id: 'cmd', 'data-command': command },
      h('input', { class: 'command-input', role: 'combobox' }),
      h('div', { class: 'command-list', role: 'listbox' },
        h('div', { role: 'group', id: 'go' }, h('a', { class: 'command-item', role: 'option', href: '/clientes', 'data-value': 'clientes' }, 'Clientes'), h('a', { class: 'command-item', role: 'option', href: '/relatorios' }, 'Relatórios')),
        h('div', { role: 'group', id: 'do' }, h('button', { class: 'command-item', role: 'option', 'aria-disabled': 'true' }, 'Estornar cobrança'), h('button', { class: 'command-item', role: 'option', 'data-value': 'nova', 'data-keywords': 'fatura' }, 'Nova cobrança'))),
      h('p', { class: 'command-empty', hidden: '' }, 'Nada encontrado')),
  ];
  const active = (p) => p.$$('[role="option"]').filter((o) => o.getAttribute('aria-selected') === 'true').map((o) => o.textContent);

  it('opens and closes with the shortcut, written for the platform', () => {
    const p = page(palette());
    expect(p.$('button').getAttribute('aria-keyshortcuts')).toBe('Control+K');
    expect(p.$('kbd').textContent).toBe('Ctrl K');
    expect(p.key('k').defaultPrevented).toBe(false);
    expect(p.key('k', { ctrlKey: true, shiftKey: true }).defaultPrevented).toBe(false);
    expect(p.key('k', { ctrlKey: true }).defaultPrevented).toBe(true);
    expect(p.$('dialog').open).toBe(true);
    p.key('K', { ctrlKey: true });
    expect(p.$('dialog').open).toBe(false);

    const apple = page(palette(), { platform: 'MacIntel' });
    expect(apple.$('kbd').textContent).toBe('⌘ K');
    expect(apple.key('k', { ctrlKey: true }).defaultPrevented).toBe(false);
    expect(apple.key('k', { metaKey: true }).defaultPrevented).toBe(true);
  });

  it('skips an element that is not on the screen and uses the next one with the same shortcut', () => {
    const p = page((h) => [h('button', { 'data-open': 'phone', 'data-hotkey': 'mod+k', hidden: '' }), h('dialog', { class: 'modal', id: 'phone' }), ...palette()(h)]);
    p.key('k', { ctrlKey: true });
    expect(p.$$('dialog').map((dialog) => dialog.open)).toEqual([false, true]);
  });

  it('focuses a field instead of clicking it', () => {
    const p = page((h) => h('label', { class: 'search' }, h('input', { id: 'q', 'data-hotkey': 'alt+b' })));
    // No Mac, Alt troca o caractere: vale a posição da tecla.
    expect(p.key('∫', { altKey: true, code: 'KeyB' }).defaultPrevented).toBe(true);
    expect(p.document.activeElement).toBe(p.$('input'));
  });

  it('does not act behind another modal', () => {
    const p = page((h) => [...palette()(h), h('dialog', { class: 'modal', id: 'busy' })]);
    p.$('[id="busy"]').showModal();
    expect(p.key('k', { ctrlKey: true }).defaultPrevented).toBe(true);
    expect(p.$('dialog').open).toBe(false);
  });

  it('filters by text and keywords, hides empty groups and says how many are left', () => {
    const p = page(palette());
    const input = p.$('.command-input');
    expect(active(p)).toEqual(['Clientes']);
    p.type(input, 'FATURA');
    expect(p.$$('[role="option"]').filter((o) => !o.hidden).map((o) => o.textContent)).toEqual(['Nova cobrança']);
    expect(p.$('[id="go"]').hidden).toBe(true);
    expect(p.$('[id="do"]').hidden).toBe(false);
    expect(p.$('[role="status"]').textContent).toBe('1 resultado');
    expect(active(p)).toEqual(['Nova cobrança']);
    p.type(input, 'xyz');
    expect(p.$('.command-empty').hidden).toBe(false);
    expect(input.hasAttribute('aria-activedescendant')).toBe(false);
    expect(() => p.key('ArrowDown', {}, input)).not.toThrow();
    expect(() => p.key('Enter', {}, input)).not.toThrow();
  });

  it('moves over the enabled items, wraps around and runs the active one', () => {
    const p = page(palette());
    p.$('button').click();
    const input = p.$('.command-input');
    p.key('ArrowDown', {}, input);
    p.key('ArrowDown', {}, input);
    expect(active(p)).toEqual(['Nova cobrança']);
    expect(p.document.scrolledTo.textContent).toBe('Nova cobrança');
    expect(input.getAttribute('aria-activedescendant')).toBe(p.document.scrolledTo.id);
    p.key('ArrowDown', {}, input);
    expect(active(p)).toEqual(['Clientes']);
    p.key('ArrowUp', {}, input);
    p.type(input, 'nova');
    expect(p.key('Enter', {}, input).defaultPrevented).toBe(true);
    expect(p.events.map(([name, detail]) => [name, detail.value])).toEqual([['tk:command', 'nova']]);
    expect(p.$('dialog').open).toBe(false);
    // Fechada, volta ao começo.
    expect(input.value).toBe('');
    expect(active(p)).toEqual(['Clientes']);
  });

  it('leaves an unavailable item alone, and leaves the filtering to the page with data-command="remote"', () => {
    const p = page(palette('remote'));
    p.$('button').click();
    p.$('[aria-disabled="true"]').click();
    expect(p.events).toEqual([]);
    expect(p.$('dialog').open).toBe(true);
    p.type(p.$('.command-input'), 'xyz');
    expect(p.$$('[role="option"]').some((o) => o.hidden)).toBe(false);
  });
});

describe('combobox filter', () => {
  const combo = (h) => h('div', { 'data-combobox': '', 'data-combobox-filter': '' }, h('input', { role: 'combobox' }), h('div', { role: 'listbox' }, ...['São Paulo', 'Recife', 'São Luís'].map((city) => h('div', { role: 'option' }, city))));

  it('opens while typing, hides what does not match and brings the list back after a choice', () => {
    const p = page(combo);
    const input = p.$('input');
    const list = p.$('[role="listbox"]');
    const shown = () => p.$$('[role="option"]').filter((o) => !o.hidden).map((o) => o.textContent);
    expect(list.hidden).toBe(true);
    p.type(input, 'sao');
    expect(list.hidden).toBe(false);
    expect(input.getAttribute('aria-expanded')).toBe('true');
    expect(shown()).toEqual(['São Paulo', 'São Luís']);
    p.type(input, 'zzz');
    expect(list.hidden).toBe(true);
    expect(input.getAttribute('aria-expanded')).toBe('false');
    p.type(input, 'luis');
    p.key('ArrowDown', {}, input);
    p.key('Enter', {}, input);
    expect(input.value).toBe('São Luís');
    expect(list.hidden).toBe(true);
    expect(shown()).toHaveLength(3);
  });
});

describe('tree', () => {
  const tree = (h) => {
    const leaf = (name, attrs = {}) => h('li', { 'data-value': name, ...attrs }, h('span', { class: 'tree-item' }, name));
    return h('ul', { class: 'tree', 'data-tree': '', 'aria-label': 'Arquivos' },
      h('li', { 'data-value': 'src', 'data-expanded': 'false' }, h('span', { class: 'tree-item' }, 'src'), h('ul', {}, leaf('app.ts'), leaf('rotas.ts'))),
      h('li', { 'data-value': 'docs' }, h('span', { class: 'tree-item' }, 'docs'), h('ul', {}, leaf('guia.md'))),
      leaf('remoto', { 'data-expanded': 'false' }),
      leaf('preso', { 'aria-disabled': 'true' }));
  };
  const item = (p, value) => p.$(`[data-value="${value}"]`);
  const at = (p) => p.document.activeElement.getAttribute('data-value');

  it('adds the roles, names each item after its row and keeps one focus stop', () => {
    const p = page(tree);
    expect(p.$('.tree').getAttribute('role')).toBe('tree');
    expect(p.$$('[role="treeitem"]')).toHaveLength(7);
    expect(p.$$('[role="group"]')).toHaveLength(2);
    expect(item(p, 'src').getAttribute('aria-expanded')).toBe('false');
    expect(item(p, 'docs').getAttribute('aria-expanded')).toBe('true');
    expect(item(p, 'remoto').getAttribute('aria-expanded')).toBe('false');
    expect(item(p, 'guia.md').hasAttribute('aria-expanded')).toBe(false);
    expect(p.document.getElementById(item(p, 'docs').getAttribute('aria-labelledby')).textContent).toBe('docs');
    expect(p.$$('li').filter((li) => li.tabIndex === 0)).toEqual([item(p, 'src')]);
  });

  it('puts the focus stop on the item that starts selected, or on the current page', () => {
    const p = page((h) => h('ul', { class: 'tree', 'data-tree': '' }, h('li', {}, h('a', { class: 'tree-item' }, 'a')), h('li', { 'aria-selected': 'true' }, h('a', { class: 'tree-item' }, 'b'))));
    expect(p.$$('li').map((li) => li.tabIndex)).toEqual([-1, 0]);
    const links = page((h) => h('ul', { class: 'tree', 'data-tree': '' }, h('li', {}, h('a', { class: 'tree-item' }, 'a')), h('li', {}, h('a', { class: 'tree-item', 'aria-current': 'page' }, 'b'))));
    expect(links.$$('li').map((li) => li.tabIndex)).toEqual([-1, 0]);
  });

  it('walks the visible items, opens, enters, leaves and collapses', () => {
    const p = page(tree);
    item(p, 'src').focus();
    const steps = [['ArrowDown', 'docs'], ['ArrowDown', 'guia.md'], ['ArrowLeft', 'docs'], ['ArrowUp', 'src'], ['ArrowRight', 'src'], ['ArrowRight', 'app.ts'], ['End', 'preso'], ['Home', 'src'], ['ArrowLeft', 'src'], ['ArrowDown', 'docs']];
    for (const [name, expected] of steps) {
      expect(p.key(name).defaultPrevented, name).toBe(true);
      expect(at(p), name).toBe(expected);
    }
    expect(p.events).toEqual([['tk:tree-toggle', { value: 'src', expanded: true }], ['tk:tree-toggle', { value: 'src', expanded: false }]]);
    expect(p.key('Tab').defaultPrevented).toBe(false);
  });

  it('selects with a click, Enter and Space, and ignores an unavailable item', () => {
    const p = page(tree);
    item(p, 'guia.md').querySelector('.tree-item').click();
    expect(item(p, 'guia.md').getAttribute('aria-selected')).toBe('true');
    p.key('Home');
    p.key('Enter');
    expect(p.$$('[aria-selected="true"]')).toEqual([item(p, 'src')]);
    expect(item(p, 'src').getAttribute('aria-expanded')).toBe('true');
    p.key('End');
    const before = p.events.length;
    p.key(' ');
    expect(p.events).toHaveLength(before);
    expect(p.$$('[aria-selected="true"]')).toEqual([item(p, 'src')]);
  });

  it('finds an item by its first letters', () => {
    const p = page(tree);
    item(p, 'src').focus();
    p.key('g');
    expect(at(p)).toBe('guia.md');
    p.key('u');
    expect(at(p)).toBe('guia.md');
    p.key('z');
    expect(at(p)).toBe('guia.md');
  });

  it('accepts children loaded after the page', () => {
    const p = page(tree);
    item(p, 'remoto').querySelector('.tree-item').click();
    expect(p.events[0]).toEqual(['tk:tree-toggle', { value: 'remoto', expanded: true }]);
    item(p, 'remoto').append(p.h('ul', {}, p.h('li', { 'data-value': 'novo' }, p.h('a', { class: 'tree-item', href: '/novo' }, 'novo'))));
    p.key('ArrowRight');
    expect(at(p)).toBe('novo');
    expect(item(p, 'novo').getAttribute('role')).toBe('treeitem');
    expect(item(p, 'novo').querySelector('a').tabIndex).toBe(-1);
    // Recolher pela linha com o foco dentro devolve o foco à pasta.
    p.key('ArrowLeft');
    p.key('ArrowLeft');
    expect(at(p)).toBe('remoto');
    expect(item(p, 'remoto').getAttribute('aria-expanded')).toBe('false');
  });

  it('shows everything open without JavaScript: only aria-expanded, which the script writes, hides a list', () => {
    expect(css).toContain('.tree [aria-expanded="false"] > ul { display: none; }');
    expect(css).not.toMatch(/\[data-expanded[^{]*\{[^}]*display: none/);
  });
});

describe('resizable panels', () => {
  const panes = (attrs = {}) => (h) => {
    const box = h('div', { class: 'resizable', 'data-resizable': '', 'data-min': '20', 'data-max': '70', ...attrs }, h('div', { class: 'resizable-pane' }), h('div', { class: 'resizable-handle' }), h('div', { class: 'resizable-pane' }));
    box.style.setProperty('--pane', '40%');
    box.rect = { left: 100, top: 0, width: 1000, height: 500 };
    return box;
  };
  const size = (p) => p.$('.resizable').style.getPropertyValue('--pane');

  it('describes the divider and moves it with the keyboard inside the limits', () => {
    const p = page(panes());
    const handle = p.$('.resizable-handle');
    expect(['role', 'aria-orientation', 'aria-valuenow', 'aria-valuemin', 'aria-valuemax', 'aria-label', 'tabindex'].map((name) => handle.getAttribute(name))).toEqual(['separator', 'vertical', '40', '20', '70', 'Redimensionar painéis', '0']);
    for (const [name, init, expected] of [['ArrowRight', {}, '42%'], ['ArrowLeft', { shiftKey: true }, '32%'], ['Home', {}, '20%'], ['ArrowLeft', {}, '20%'], ['End', {}, '70%']]) {
      p.key(name, init, handle);
      expect(size(p), name).toBe(expected);
    }
    expect(handle.getAttribute('aria-valuenow')).toBe('70');
    expect(p.key('ArrowUp', {}, handle).defaultPrevented).toBe(false);
    p.fire(handle, 'dblclick');
    expect(size(p)).toBe('40%');
    expect(p.events.at(-1)).toEqual(['tk:resize', { value: 40 }]);
  });

  it('follows the pointer and reports the size once, at the end', () => {
    const p = page(panes());
    const handle = p.$('.resizable-handle');
    p.fire(handle, 'pointerdown', { button: 0, pointerId: 1 });
    p.fire(handle, 'pointermove', { clientX: 600 });
    p.fire(handle, 'pointermove', { clientX: 5000 });
    expect(size(p)).toBe('70%');
    expect(p.events).toEqual([]);
    p.fire(handle, 'lostpointercapture');
    p.fire(handle, 'pointermove', { clientX: 400 });
    expect(size(p)).toBe('70%');
    expect(p.events).toEqual([['tk:resize', { value: 70 }]]);
  });

  it('works in a column and from right to left', () => {
    const column = page(panes({ 'data-orientation': 'vertical' }));
    expect(column.$('.resizable-handle').getAttribute('aria-orientation')).toBe('horizontal');
    column.key('ArrowDown', {}, column.$('.resizable-handle'));
    expect(size(column)).toBe('42%');
    const rtl = page(panes(), { direction: 'rtl' });
    rtl.key('ArrowLeft', {}, rtl.$('.resizable-handle'));
    expect(size(rtl)).toBe('42%');
  });
});

describe('carousel', () => {
  const carousel = (h) => {
    const slides = [0, 1, 2].map(() => h('li'));
    const track = h('ul', { class: 'carousel-track', tabindex: '0' }, ...slides);
    slides.forEach((slide, i) => {
      slide.getBoundingClientRect = () => ({ left: i * 300 - track.scrollLeft });
    });
    Object.assign(track, { scrollLeft: 0, scrollWidth: 900, clientWidth: 300 });
    return h('section', { class: 'carousel', 'data-carousel': '' }, track, h('div', { class: 'carousel-controls' }, h('p', { class: 'carousel-status' }), h('button', { 'data-carousel-step': '-1' }), h('button', { 'data-carousel-step': '1' })));
  };

  it('steps one item at a time, stops at the ends and says where it is', () => {
    const p = page(carousel);
    const [back, next] = p.$$('button');
    const track = p.$('.carousel-track');
    const press = (button) => {
      button.click();
      p.fire(track, 'scroll');
    };
    const state = () => [p.$('.carousel-status').textContent, back.getAttribute('aria-disabled'), next.getAttribute('aria-disabled')];
    expect(state()).toEqual(['1 de 3', 'true', 'false']);
    press(next);
    expect(state()).toEqual(['2 de 3', 'false', 'false']);
    press(next);
    expect(state()).toEqual(['3 de 3', 'false', 'true']);
    press(next);
    expect(track.scrollLeft).toBe(600);
    // Depois de rolar com o dedo até o meio de um item, "anterior" vai ao começo dele.
    track.scrollLeft = 450;
    press(back);
    expect(track.scrollLeft).toBe(300);
  });
});

describe('CSS of the new components', () => {
  it('hides the controls that need the script when it does not run', () => {
    expect(css).toContain(':root:not(.tk-js) .carousel-controls { display: none; }');
    expect(css).toContain(':root:not(.tk-js) .resizable-handle::after { display: none; }');
  });

  it('turns off the entrance of the sheet under prefers-reduced-motion', () => {
    expect(css).toMatch(/prefers-reduced-motion: reduce\) \{\s*\.modal, \.modal::backdrop, \.modal\.drawer, \.modal\.sheet \{ transition: none; \}/);
  });
});
