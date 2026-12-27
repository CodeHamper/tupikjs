// Sorting, selection and paging of table[data-tk-table], run on the minified scripts that people load.
import { describe, expect, it } from 'vitest';
import { buildDataScript, buildScript, minifyScript } from '../scripts/build.mjs';
import { runPage } from './mini-dom.mjs';

const data = await minifyScript(await buildDataScript());
const ui = await minifyScript(await buildScript());

/** The page with the events of the table in `fired`: [name, detail]. */
const run = (build, { script = data, ...options } = {}) => {
  const fired = [];
  const page = runPage(script, build, {
    lang: 'en',
    ...options,
    before: (document) => {
      for (const name of ['sort', 'selection', 'page']) document.addEventListener(`tupik:${name}`, (e) => fired.push([name, e.detail, e.target.id]));
    },
  });
  // Values made in the page have the prototypes of its own realm.
  return { ...page, fired: () => JSON.parse(JSON.stringify(fired)), el: (id) => page.document.getElementById(id) };
};

const sortButton = (h, name, label = name) => h('th', { scope: 'col', id: `th-${name}` }, h('button', { type: 'button', class: 'th-sort', 'data-sort': name, id: `sort-${name}` }, label));
/** A table of one sortable column, with a cell for each value: a text, or [text, attributes]. */
const columnPage = (values, { attrs = {}, ...options } = {}) =>
  run((h) => [
    h('table', { id: 't', 'data-tk-table': '', ...attrs },
      h('thead', {}, h('tr', {}, sortButton(h, 'x', 'Amount'))),
      h('tbody', {}, ...values.map((value) => {
        const [text, cell] = Array.isArray(value) ? value : [value, {}];
        return h('tr', {}, h('td', cell, text));
      }))),
  ], options);
const cells = (page) => page.$$('td').map((td) => td.textContent);
/** The column after one click, and after two. */
const sorted = (values, options) => {
  const page = columnPage(values, options);
  page.el('sort-x').click();
  const up = cells(page);
  page.el('sort-x').click();
  return { up, down: cells(page) };
};

describe('data table: sort', () => {
  it('goes ascending, descending and back to the order of the page, and says so in aria-sort', () => {
    const page = columnPage(['Oficina', 'aurora', 'Casa', 'Ótica']);
    const steps = [];
    expect(page.el('th-x').getAttribute('aria-sort')).toBe('none');
    for (let i = 0; i < 4; i++) {
      page.el('sort-x').click();
      steps.push([page.el('th-x').getAttribute('aria-sort'), cells(page).join(' ')]);
    }
    expect(steps).toEqual([
      ['ascending', 'aurora Casa Oficina Ótica'],
      ['descending', 'Ótica Oficina Casa aurora'],
      ['none', 'Oficina aurora Casa Ótica'],
      ['ascending', 'aurora Casa Oficina Ótica'],
    ]);
  });

  it('sorts numbers as numbers, in the format of the language', () => {
    expect(sorted(['$2,450.00', '$680.00', '-$5.50', '$1,200.00']).up).toEqual(['-$5.50', '$680.00', '$1,200.00', '$2,450.00']);
    expect(sorted(['R$ 2.450,00', 'R$ 680,00', 'R$ 1.200,50', 'R$ 1.200,05'], { lang: 'pt-BR' }).up).toEqual(['R$ 680,00', 'R$ 1.200,05', 'R$ 1.200,50', 'R$ 2.450,00']);
    expect(sorted(['12%', '3.5%', '100%']).up).toEqual(['3.5%', '12%', '100%']);
    expect(sorted(['0.125', '0.5', '0.25']).up).toEqual(['0.125', '0.25', '0.5']);
    expect(sorted(['Item 10', 'Item 9']).up).toEqual(['Item 9', 'Item 10']);
  });

  it('reads amounts in the language nearest to the table, not in the one of the page', () => {
    // As English these would be 1.2 and 680.
    expect(sorted(['R$ 1.200,00', 'R$ 680,00'], { attrs: { lang: 'pt-BR' } }).up).toEqual(['R$ 680,00', 'R$ 1.200,00']);
  });

  it('a lang that Intl refuses does not stop the sort', () => {
    const page = columnPage(['b', '10', 'a', '9'], { attrs: { lang: 'pt_BR' } });
    page.el('sort-x').click();
    expect(cells(page)).toEqual(['9', '10', 'a', 'b']);
    expect(page.el('th-x').getAttribute('aria-sort')).toBe('ascending');
    expect(page.fired()).toEqual([['sort', { column: 'x', direction: 'ascending' }, 't']]);
    expect(page.$('.table-live').textContent).toBe('Sort by Amount: ascending');
  });

  it('does not read a date as a number', () => {
    // Without the dots these would be 1032026 and 2112026, in the other order.
    expect(sorted(['10.3.2026', '2.11.2026'], { lang: 'pt-BR' }).up).toEqual(['2.11.2026', '10.3.2026']);
  });

  it('prefers data-sort-value, then data-value, in the format of a machine whatever the language', () => {
    const dates = [['12/03/2026', { 'data-value': '2026-03-12' }], ['02/04/2026', { 'data-value': '2026-04-02' }], ['30/01/2026', { 'data-value': '2026-01-30' }]];
    expect(sorted(dates, { lang: 'pt-BR' }).up).toEqual(['30/01/2026', '12/03/2026', '02/04/2026']);
    const amounts = [['b', { 'data-value': '1200.5' }], ['a', { 'data-value': '1300.25' }], ['c', { 'data-value': '9', 'data-sort-value': '5000' }]];
    expect(sorted(amounts, { lang: 'pt-BR' }).up).toEqual(['b', 'a', 'c']);
  });

  it('leaves empty cells at the end both ways, and text after numbers', () => {
    const { up, down } = sorted(['', '30', 'n/a', '4']);
    expect(up).toEqual(['4', '30', 'n/a', '']);
    expect(down).toEqual(['30', '4', 'n/a', '']);
  });

  it('keeps the order of the page between equal values', () => {
    const page = run((h) => [
      h('table', { id: 't', 'data-tk-table': '' },
        h('thead', {}, h('tr', {}, sortButton(h, 'x'))),
        h('tbody', {}, ...['p1', 'p2', 'p3'].map((id) => h('tr', { id }, h('td', {}, 'same'))))),
    ]);
    page.el('sort-x').click();
    page.el('sort-x').click();
    expect(page.$$('tr').slice(1).map((row) => row.id)).toEqual(['p1', 'p2', 'p3']);
  });

  it('sorts one column at a time and only inside each tbody', () => {
    const row = (h, a, b) => h('tr', {}, h('td', {}, a), h('td', {}, b));
    const page = run((h) => [
      h('table', { id: 't', 'data-tk-table': '' },
        h('thead', {}, h('tr', {}, sortButton(h, 'a'), sortButton(h, 'b'))),
        h('tbody', { id: 'b1' }, row(h, 'x', '1'), row(h, 'w', '2')),
        h('tbody', { id: 'b2' }, row(h, 'c', '9'), row(h, 'a', '8'))),
    ]);
    page.el('sort-a').click();
    page.el('sort-b').click();
    expect(page.el('th-a').getAttribute('aria-sort')).toBe('none');
    expect(page.el('th-b').getAttribute('aria-sort')).toBe('ascending');
    expect(page.el('b1').textContent).toBe('x1w2');
    expect(page.el('b2').textContent).toBe('a8c9');
  });

  it('announces each change in a live region that was already on the page', () => {
    const page = columnPage(['2', '1']);
    const live = page.$('.table-live');
    expect([live.getAttribute('role'), live.textContent]).toEqual(['status', '']);
    page.el('sort-x').click();
    expect(live.textContent).toBe('Sort by Amount: ascending');
    page.el('sort-x').click();
    expect(live.textContent).toBe('Sort by Amount: descending');
    page.el('sort-x').click();
    expect(live.textContent).toBe('Sort by Amount: none');
    expect(page.$$('.table-live')).toHaveLength(1);
  });

  it('takes the announcement from the table', () => {
    const page = columnPage(['2', '1'], { attrs: { 'data-live-ascending': 'Ordenado por {column}, crescente', 'data-live-none': 'Ordem original' } });
    page.el('sort-x').click();
    expect(page.$('.table-live').textContent).toBe('Ordenado por Amount, crescente');
    page.el('sort-x').click();
    page.el('sort-x').click();
    expect(page.$('.table-live').textContent).toBe('Ordem original');
  });

  it('announces the name of the column as it is written, even with a $ pattern', () => {
    const page = run((h) => [h('table', { 'data-tk-table': '' }, h('thead', {}, h('tr', {}, sortButton(h, 'x', "US$& $'"))), h('tbody', {}))]);
    page.el('sort-x').click();
    expect(page.$('.table-live').textContent).toBe("Sort by US$& $': ascending");
  });

  it('fires tupik:sort from the table, with the column and the direction', () => {
    const page = columnPage(['2', '1']);
    for (let i = 0; i < 3; i++) page.el('sort-x').click();
    expect(page.fired()).toEqual(['ascending', 'descending', 'none'].map((direction) => ['sort', { column: 'x', direction }, 't']));
  });

  it('remote: fires the event, marks the header, announces, and leaves the rows alone', () => {
    const page = columnPage(['2', '1', '3'], { attrs: { 'data-tk-table': 'remote' } });
    page.el('sort-x').click();
    expect(page.fired()).toEqual([['sort', { column: 'x', direction: 'ascending' }, 't']]);
    expect(page.el('th-x').getAttribute('aria-sort')).toBe('ascending');
    expect(page.$('.table-live').textContent).toBe('Sort by Amount: ascending');
    expect(cells(page)).toEqual(['2', '1', '3']);
  });
});

const KEYS = ['k1', 'k2', 'k3'];
const selectionPage = ({ checked = [], disabled = [], hidden = [], ...options } = {}) =>
  run((h) => [
    h('div', { class: 'table-bulk-bar', 'data-tk-for': 't', id: 'bar', hidden: '' }, h('span', { 'data-selected-count': '', id: 'count' }, '0')),
    h('div', { class: 'table-bulk-bar', 'data-tk-for': 'other', id: 'other-bar', hidden: '' }),
    h('table', { id: 't', 'data-tk-table': '' },
      h('thead', {}, h('tr', {}, h('th', {}, h('input', { type: 'checkbox', 'data-tk-select': '', id: 'master' })), sortButton(h, 'x'))),
      h('tbody', {}, ...KEYS.map((key, i) => {
        const box = h('input', { type: 'checkbox', 'data-tk-select': '', id: key, ...(disabled.includes(key) ? { disabled: '' } : {}) });
        box.checked = checked.includes(key);
        return h('tr', { 'data-key': key, ...(hidden.includes(key) ? { hidden: '' } : {}) }, h('td', {}, box, h('input', { type: 'checkbox', id: `flag-${key}` })), h('td', {}, String(9 - i)));
      }))),
  ], options);
/** What the browser does on a click: changes the box and fires `change`. */
const toggle = (page, id) => {
  const box = page.el(id);
  box.checked = !box.checked;
  box.indeterminate = false;
  page.fire(box, 'change', { bubbles: true });
};
const state = (page) => ({
  master: page.el('master').checked ? 'all' : page.el('master').indeterminate ? 'some' : 'none',
  rows: KEYS.filter((key) => page.el(key).closest('tr').getAttribute('aria-selected') === 'true'),
  bar: page.el('bar').hidden ? null : page.el('count').textContent,
});

describe('data table: selection', () => {
  it('follows each row: aria-selected, the master box, the bar and the count', () => {
    const page = selectionPage();
    expect(state(page)).toEqual({ master: 'none', rows: [], bar: null });
    expect(page.el('k1').closest('tr').getAttribute('aria-selected')).toBe('false');
    toggle(page, 'k2');
    expect(state(page)).toEqual({ master: 'some', rows: ['k2'], bar: '1' });
    toggle(page, 'k1');
    toggle(page, 'k3');
    expect(state(page)).toEqual({ master: 'all', rows: KEYS, bar: '3' });
    toggle(page, 'k1');
    expect(state(page)).toEqual({ master: 'some', rows: ['k2', 'k3'], bar: '2' });
    expect(page.fired()).toEqual([['k2'], ['k1', 'k2'], KEYS, ['k2', 'k3']].map((keys) => ['selection', { keys }, 't']));
    expect(page.el('other-bar').hidden).toBe(true);
  });

  it('the master box selects all and none, with one event each', () => {
    const page = selectionPage();
    toggle(page, 'master');
    expect(state(page)).toEqual({ master: 'all', rows: KEYS, bar: '3' });
    toggle(page, 'master');
    expect(state(page)).toEqual({ master: 'none', rows: [], bar: null });
    expect(page.fired()).toEqual([['selection', { keys: KEYS }, 't'], ['selection', { keys: [] }, 't']]);
  });

  it('the master box does not reach a disabled box or a hidden row', () => {
    const page = selectionPage({ disabled: ['k1'], hidden: ['k3'] });
    toggle(page, 'master');
    expect(state(page)).toEqual({ master: 'all', rows: ['k2'], bar: '1' });
  });

  it('starts from the boxes that come checked, with no event', () => {
    const page = selectionPage({ checked: ['k3'] });
    expect(state(page)).toEqual({ master: 'some', rows: ['k3'], bar: '1' });
    expect(page.fired()).toEqual([]);
  });

  it('a box in a row header (th scope="row") is the box of its row, not the master', () => {
    const page = run((h) => {
      const box = (id) => h('input', { type: 'checkbox', 'data-tk-select': '', id });
      return [
        h('table', { id: 't', 'data-tk-table': '' },
          h('thead', {}, h('tr', {}, h('th', {}, box('master')))),
          h('tbody', {}, ...['a', 'b'].map((key) => h('tr', { 'data-key': key }, h('th', { scope: 'row' }, box(key)))))),
      ];
    });
    toggle(page, 'a');
    expect(['a', 'b', 'master'].map((id) => page.el(id).checked)).toEqual([true, false, false]);
    expect([page.el('a').indeterminate, page.el('master').indeterminate]).toEqual([false, true]);
    toggle(page, 'master');
    expect(['a', 'b'].map((id) => page.el(id).checked)).toEqual([true, true]);
    expect(page.fired().map(([, detail]) => detail.keys)).toEqual([['a'], ['a', 'b']]);
  });

  it('finds the bar of a table whose id has quotes', () => {
    const id = 'a"] b';
    const page = run((h) => [
      h('div', { class: 'table-bulk-bar', 'data-tk-for': id, id: 'bar', hidden: '' }),
      h('table', { id, 'data-tk-table': '' }, h('tbody', {}, h('tr', { 'data-key': 'k' }, h('td', {}, h('input', { type: 'checkbox', 'data-tk-select': '', id: 'k' }))))),
    ]);
    toggle(page, 'k');
    expect(page.el('bar').hidden).toBe(false);
  });

  it('leaves the other boxes of the row alone', () => {
    const page = selectionPage();
    toggle(page, 'flag-k1');
    expect(state(page).rows).toEqual([]);
    toggle(page, 'master');
    expect(page.el('flag-k2').checked).toBe(false);
    expect(page.fired()).toHaveLength(1);
  });

  it('survives a sort: same rows, and no selection event', async () => {
    const page = selectionPage({ checked: ['k1'] });
    page.el('sort-x').click();
    await Promise.resolve();
    expect(page.$$('tbody > tr').map((row) => row.dataset.key)).toEqual(['k3', 'k2', 'k1']);
    expect(state(page).rows).toEqual(['k1']);
    expect(page.fired().map(([name]) => name)).toEqual(['sort']);
  });

  it('counts again when the app replaces the rows, and does not answer its own changes', async () => {
    const page = selectionPage({ checked: ['k1', 'k2'] });
    expect(state(page).bar).toBe('2');
    page.$('tbody').replaceChildren(page.h('tr', { 'data-key': 'k9' }, page.h('td', {}, page.h('input', { type: 'checkbox', 'data-tk-select': '', id: 'k9' }))));
    for (let i = 0; i < 20; i++) await Promise.resolve();
    expect([page.el('bar').hidden, page.el('count').textContent, page.el('master').indeterminate]).toEqual([true, '0', false]);
    expect(page.el('k9').closest('tr').getAttribute('aria-selected')).toBe('false');
    expect(page.observed.runs).toBeLessThanOrEqual(2);
  });

  it('takes a table that enters the page later', async () => {
    const page = run(() => []);
    const { h } = page;
    page.document.body.append(h('table', { id: 't', 'data-tk-table': '' }, h('thead', {}, h('tr', {}, sortButton(h, 'x'))), h('tbody', {}, h('tr', {}, h('td', {}, '2')), h('tr', {}, h('td', {}, '1')))));
    await Promise.resolve();
    expect(page.el('th-x').getAttribute('aria-sort')).toBe('none');
    page.el('sort-x').click();
    expect(cells(page)).toEqual(['1', '2']);
  });
});

const pagingPage = ({ mode = 'remote', current = '1', nav = { 'data-tk-for': 't' }, ...options } = {}) =>
  run((h) => {
    const link = (id, attrs, text) => h('a', { class: 'page-link', id, href: `?page=${id}`, ...attrs }, text);
    return [
      h('table', { id: 't', 'data-tk-table': mode }, h('tbody', {})),
      h('nav', { class: 'pagination', ...nav },
        link('prev', { 'data-page': 'prev', ...(current === '1' ? { 'aria-disabled': 'true' } : {}) }, 'Previous'),
        ...['1', '2', '3'].map((n) => link(`p${n}`, n === current ? { 'aria-current': 'page' } : {}, n)),
        link('p9', { 'data-page': '9' }, 'Last'),
        link('next', { 'data-page': 'next' }, 'Next')),
    ];
  }, options);
const paging = (page) => ({
  current: page.$$('[aria-current="page"]').map((link) => link.id),
  off: ['prev', 'next'].filter((id) => page.el(id).getAttribute('aria-disabled') === 'true'),
});

describe('data table: paging', () => {
  it('remote: a number marks its link, fires tupik:page and does not navigate', () => {
    const page = pagingPage();
    expect(page.el('p2').click().defaultPrevented).toBe(true);
    expect(paging(page)).toEqual({ current: ['p2'], off: [] });
    expect(page.el('p9').click().defaultPrevented).toBe(true);
    expect(paging(page)).toEqual({ current: ['p9'], off: ['next'] });
    expect(page.fired()).toEqual([['page', { page: 2 }, 't'], ['page', { page: 9 }, 't']]);
  });

  it('remote: previous and next go one page from the current one', () => {
    const page = pagingPage();
    page.el('next').click();
    page.el('next').click();
    page.el('prev').click();
    expect(page.fired().map(([, detail]) => detail.page)).toEqual([2, 3, 2]);
    expect(paging(page)).toEqual({ current: ['p2'], off: [] });
    page.el('prev').click();
    expect(paging(page)).toEqual({ current: ['p1'], off: ['prev'] });
  });

  /** `1 2 [3] … 9`: the pages 4 to 8 have no link. Each click says whether the browser would follow the `href`. */
  const shortPage = () => {
    const page = run((h) => {
      const link = (id, attrs, text) => h('a', { class: 'page-link', id, href: `?page=${id}`, ...attrs }, text);
      return [
        h('table', { id: 't', 'data-tk-table': 'remote' }, h('tbody', {})),
        h('nav', { class: 'pagination', id: 'nav', 'data-tk-for': 't' },
          link('prev', { 'data-page': 'prev' }, 'Previous'), link('p1', {}, '1'), link('p2', {}, '2'), link('p3', { 'aria-current': 'page' }, '3'),
          h('span', {}, '…'), link('p9', {}, '9'), link('next', { 'data-page': 'next' }, 'Next')),
      ];
    });
    return { ...page, follows: (id) => !page.el(id).click().defaultPrevented, pages: () => page.fired().map(([, detail]) => detail.page) };
  };

  it('remote: in a shortened list, next goes on through the pages that have no link', () => {
    const page = shortPage();
    expect(page.follows('next')).toBe(false);
    expect(page.fired()).toEqual([['page', { page: 4 }, 't']]);
    expect(page.el('nav').getAttribute('data-page')).toBe('4');
    expect(paging(page)).toEqual({ current: [], off: [] });
    expect(page.follows('next')).toBe(false);
    expect(page.pages()).toEqual([4, 5]);
    expect(page.el('nav').getAttribute('data-page')).toBe('5');
  });

  it('remote: in a shortened list, previous and the numbers work from a page that has no link', () => {
    const page = shortPage();
    for (const id of ['next', 'next', 'prev', 'prev']) expect(page.follows(id), id).toBe(false);
    expect(page.pages()).toEqual([4, 5, 4, 3]);
    expect(paging(page).current).toEqual(['p3']);
    for (const id of ['next', 'p9', 'prev']) expect(page.follows(id), id).toBe(false);
    expect(page.pages().slice(4)).toEqual([4, 9, 8]);
    expect(paging(page)).toEqual({ current: [], off: [] });
  });

  it('remote: when the app draws the links again, the page it marks is the current one', () => {
    const page = shortPage();
    page.follows('next');
    // A new filter: the app is back on page 1.
    const link = (id, attrs, text) => page.h('a', { class: 'page-link', id, href: '#', ...attrs }, text);
    page.el('nav').replaceChildren(link('p1', { 'aria-current': 'page' }, '1'), link('p2', {}, '2'), link('next', { 'data-page': 'next' }, 'Next'));
    page.follows('next');
    expect(page.pages()).toEqual([4, 2]);
  });

  it('a disabled link does nothing, in both modes', () => {
    for (const mode of ['remote', '']) {
      const page = pagingPage({ mode });
      expect(page.el('prev').click().defaultPrevented, mode).toBe(true);
      expect(page.fired(), mode).toEqual([]);
      expect(paging(page).current, mode).toEqual(['p1']);
    }
  });

  it('remote: next is disabled on the last page, and a click on it goes nowhere', () => {
    const page = pagingPage();
    page.el('p9').click();
    expect(page.el('next').getAttribute('aria-disabled')).toBe('true');
    expect(page.el('next').click().defaultPrevented).toBe(true);
    expect(page.fired()).toEqual([['page', { page: 9 }, 't']]);
    expect(paging(page)).toEqual({ current: ['p9'], off: ['next'] });
    // There is a way back, and next works again.
    page.el('prev').click();
    expect(page.fired().at(-1)).toEqual(['page', { page: 8 }, 't']);
    expect(paging(page).off).toEqual([]);
  });

  it('remote: the current page does not fire again', () => {
    const page = pagingPage();
    expect(page.el('p1').click().defaultPrevented).toBe(true);
    expect(page.fired()).toEqual([]);
  });

  it('remote: Ctrl, Cmd and Shift are left to the browser', () => {
    const page = pagingPage();
    for (const name of ['ctrlKey', 'metaKey', 'shiftKey']) expect(page.fire(page.el('p2'), 'click', { bubbles: true, [name]: true }), name).toBe(true);
    expect(page.fired()).toEqual([]);
    expect(paging(page).current).toEqual(['p1']);
  });

  it('remote: with no page marked, previous and next stay plain links', () => {
    const page = pagingPage({ current: 'none' });
    expect(page.el('next').click().defaultPrevented).toBe(false);
    expect(page.fired()).toEqual([]);
  });

  it('local, or pointing at no table: the links are plain links', () => {
    for (const options of [{ mode: '' }, { nav: {} }, { nav: { 'data-tk-for': 'gone' } }]) {
      const page = pagingPage(options);
      expect(page.el('p2').click().defaultPrevented).toBe(false);
      expect(paging(page).current).toEqual(['p1']);
      expect(page.fired()).toEqual([]);
    }
  });
});

/** A table of ui.js and a new one on the same page, with the same values. */
const bothPage = (script) =>
  run((h) => {
    const rows = (id) => h('tbody', { id: `${id}-rows` }, ...['b', 'a', 'c'].map((text) => h('tr', {}, h('td', {}, text))));
    return [
      h('table', { id: 'old' }, h('thead', {}, h('tr', {}, h('th', { id: 'old-th', 'data-sortable': '' }, h('button', { id: 'old-sort', 'data-sort': '' }, 'Name')))), rows('old')),
      h('table', { id: 'new', 'data-tk-table': '' }, h('thead', {}, h('tr', {}, h('th', { id: 'new-th' }, h('button', { id: 'new-sort', class: 'th-sort', 'data-sort': 'name' }, 'Name')))), rows('new')),
    ];
  }, { script });

describe('data table: next to ui.js', () => {
  const click = (page, which, times) => {
    for (let i = 0; i < times; i++) page.el(`${which}-sort`).click();
    return [page.el(`${which}-th`).getAttribute('aria-sort'), page.el(`${which}-rows`).textContent];
  };

  it.each([['ui.js first', `${ui}\n${data}`], ['data.js first', `${data}\n${ui}`]])('each table has one owner: %s', (_name, script) => {
    // Three clicks tell the two apart: ui.js goes back to ascending, data.js to the order of the page.
    const page = bothPage(script);
    expect(click(page, 'old', 1)).toEqual(['ascending', 'abc']);
    expect(page.el('new-th').getAttribute('aria-sort')).toBe('none');
    expect(page.fired()).toEqual([]);
    expect(click(page, 'new', 1)).toEqual(['ascending', 'abc']);
    expect(click(page, 'new', 1)).toEqual(['descending', 'cba']);
    expect(click(page, 'new', 1)).toEqual(['none', 'bac']);
    expect(page.fired()).toHaveLength(3);
    expect(click(page, 'old', 2)).toEqual(['ascending', 'abc']);
    expect(page.fired()).toHaveLength(3);
  });

  it('ui.js alone ignores the new table, and data.js alone ignores the old one', () => {
    expect(click(bothPage(ui), 'new', 1)).toEqual([null, 'bac']);
    expect(click(bothPage(data), 'old', 1)).toEqual([null, 'bac']);
  });

  it('data.js ignores th[data-sortable] even inside its own table', () => {
    const page = run((h) => [
      h('table', { 'data-tk-table': '' }, h('thead', {}, h('tr', {}, h('th', { 'data-sortable': '', id: 'th' }, h('button', { class: 'th-sort', 'data-sort': 'x', id: 'b' }, 'X')))), h('tbody', {})),
    ]);
    page.el('b').click();
    expect(page.fired()).toEqual([]);
    expect(page.el('th').hasAttribute('aria-sort')).toBe(false);
  });

  it('loaded twice, runs once', () => {
    const page = bothPage(`${data}\n${data}`);
    expect(page.$$('.table-live')).toHaveLength(1);
    expect(click(page, 'new', 1)).toEqual(['ascending', 'abc']);
    expect(page.fired()).toHaveLength(1);
  });

  it('alone, marks the page with tk-js and declares nothing on it', () => {
    const page = bothPage(data);
    expect(page.document.documentElement.classes).toContain('tk-js');
    expect(page.globals()).toEqual([]);
  });
});
