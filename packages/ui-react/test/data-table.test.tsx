import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { StrictMode, useState, type ReactElement } from 'react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { DataTable, loadTupikUiData, type DataTableColumn, type LocalTableProps, type RemoteTableProps } from '../src/index.js';

// The real script of @tupik/ui, not a copy of its rules.
beforeAll(() => loadTupikUiData());

interface Invoice { id: number; customer: string; amount: number; due: string }
const A = { id: 1, customer: 'Oficina', amount: 245, due: '2026-03-02' };
const B = { id: 2, customer: 'Casa', amount: 1200, due: '2026-03-10' };
const C = { id: 3, customer: 'Studio', amount: 68, due: '2026-01-12' };
const D = { id: 4, customer: 'Nexo', amount: 890, due: '2026-02-15' };
const rows: readonly Invoice[] = [A, B, C, D];
const columns: readonly DataTableColumn<Invoice>[] = [
  { key: 'customer', header: 'Customer', sortable: true },
  { key: 'amount', header: 'Amount', sortable: true, align: 'end', className: 'num', cell: (row) => `$${row.amount}`, label: 'Total' },
  { key: 'dueText', header: <b>Due</b>, sortable: true, cell: (row) => row.due.split('-').reverse().join('/'), sortValue: (row) => row.due },
];
const base = { id: 'invoices', caption: 'Invoices', columns, rows, rowKey: 'id' } as const;
const Local = (props: Partial<LocalTableProps<Invoice>>) => <DataTable<Invoice> {...base} {...props} />;
const Remote = (props: Partial<RemoteTableProps<Invoice>>) => <DataTable<Invoice> {...base} {...props} remote />;

const table = () => screen.getByRole('table');
const order = () => [...table().querySelectorAll<HTMLElement>('tr[data-key]')].filter((row) => !row.hidden).map((row) => row.dataset['key']).join('');
const sortBy = (name: string) => fireEvent.click(within(table()).getByRole('button', { name }));
const ariaSort = (name: string) => within(table()).getByRole('columnheader', { name }).getAttribute('aria-sort');
const box = (name: string) => screen.getByRole<HTMLInputElement>('checkbox', { name });
const bar = () => document.querySelector<HTMLElement>('.table-bulk-bar')!;
const link = (name: string) => screen.getByText(name, { selector: '.page-link' });
/** The script watches the page and answers in a microtask. */
const settled = () => act(async () => undefined);

describe('markup', () => {
  it('writes what the CSS and the script read', async () => {
    render(<Local density="compact" stickyHeader stickyColumn="customer" responsive busy className="table-hover" wrapClassName="max-h-96" labels={{ sortedAscending: 'Por {column}' }} selectable footer="4 rows" />);
    expect(table().className).toBe('table table-hover');
    expect(table().parentElement?.className).toBe('table-wrap max-h-96');
    expect({ ...table().dataset }).toEqual({ tkTable: '', density: 'compact', stickyHeader: '', responsive: '', liveAscending: 'Por {column}' });
    expect(table().getAttribute('aria-busy')).toBe('true');
    expect(table().querySelector('caption')?.textContent).toBe('Invoices');
    const cells = [...table().querySelectorAll<HTMLElement>('tr[data-key="1"] td')].slice(1);
    expect(cells.map((cell) => [cell.textContent, { ...cell.dataset }])).toEqual([
      ['Oficina', { label: 'Customer', stickyCol: '' }],
      ['$245', { label: 'Total', align: 'end' }],
      ['02/03/2026', { sortValue: '2026-03-02' }],
    ]);
    expect(document.querySelector('.card-footer')?.textContent).toBe('4 rows');
    sortBy('Customer');
    expect(document.querySelector('.table-live')?.textContent).toBe('Por Customer');
  });

  it('shows the empty state across the table, and values without a cell', () => {
    const empty = <p>No invoices</p>;
    const view = render(<Local rows={[]} selectable empty={empty} />);
    expect(screen.getByText('No invoices').closest('td')?.colSpan).toBe(4);
    view.unmount();
    render(<DataTable rows={[{ k: 'a', yes: true, none: null, node: <i>x</i> }]} rowKey={(row) => row.k} columns={[{ key: 'yes', header: '1' }, { key: 'none', header: '2' }, { key: 'node', header: '3' }]} />);
    expect([...table().querySelectorAll('td')].map((cell) => cell.innerHTML)).toEqual(['true', '', '<i>x</i>']);
  });
});

describe('local table', () => {
  it('sorts with the script and tells the application', () => {
    const onSort = vi.fn();
    render(<StrictMode><Local onSort={onSort} /></StrictMode>);
    sortBy('Amount');
    expect(order()).toBe('3142');
    expect(ariaSort('Amount')).toBe('ascending');
    sortBy('Amount');
    expect(order()).toBe('2413');
    sortBy('Amount');
    expect(order()).toBe('1234');
    sortBy('Due');
    expect(order()).toBe('3412');
    expect(onSort.mock.calls.map(([detail]) => `${detail.column} ${detail.direction}`)).toEqual(['amount ascending', 'amount descending', 'amount none', 'dueText ascending']);
  });

  it('keeps the sort when the rows change, with no event and no announcement', () => {
    const onSort = vi.fn();
    const heard = vi.fn();
    document.addEventListener('tupik:sort', heard);
    const view = render(<Local onSort={onSort} />);
    sortBy('Customer');
    sortBy('Customer');
    expect(order()).toBe('3142');
    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 60_000); // long after the sort was announced
    view.rerender(<Local onSort={onSort} rows={[A, C]} />);
    expect(order()).toBe('31');
    view.rerender(<Local onSort={onSort} rows={[{ id: 5, customer: 'Zeta', amount: 1, due: '2026-01-01' }, ...rows.map((row) => (row === B ? { ...B, customer: 'Pires' } : row))]} />);
    expect(order()).toBe('53214');
    expect(ariaSort('Customer')).toBe('descending');
    expect(document.querySelector('.table-live')?.textContent).toBe('');
    expect(table().hasAttribute('data-live-descending')).toBe(false);
    expect(onSort).toHaveBeenCalledTimes(2);
    expect(heard).toHaveBeenCalledTimes(2);
    // Back to the order of the new rows, which the script has not seen as a whole.
    sortBy('Customer');
    expect(order()).toBe('51234');
    view.rerender(<Local rows={[D, C, B, A]} />);
    expect(order()).toBe('4321');
    document.removeEventListener('tupik:sort', heard);
  });

  it('keeps the sort through a moment with no rows', () => {
    const view = render(<Local />);
    sortBy('Amount');
    expect(order()).toBe('3142');
    view.rerender(<Local rows={[]} empty="None" />);
    expect(order()).toBe('');
    view.rerender(<Local />);
    expect(ariaSort('Amount')).toBe('ascending');
    expect(order()).toBe('3142');
  });

  it('leaves the announcement of a sort when the application answers it with new rows', () => {
    const Fresh = () => {
      const [own, setOwn] = useState(rows);
      return <Local rows={own} onSort={() => setOwn(rows.map((row) => ({ ...row })))} />;
    };
    render(<Fresh />);
    sortBy('Customer');
    expect(order()).toBe('2413');
    expect(document.querySelector('.table-live')?.textContent).toBe('Sort by Customer: ascending');
    expect(table().hasAttribute('data-live-ascending')).toBe(false);
  });

  it.each([['a sorted table', true], ['a table with no sort', false]])('keeps the focus in a field of a cell while its row changes, in %s', (_, sorted) => {
    const heard = vi.fn();
    const Editable = () => {
      const [own, setOwn] = useState(rows);
      const edit = (id: number, customer: string) => setOwn(own.map((row) => (row.id === id ? { ...row, customer } : row)));
      const cell = (row: Invoice) => <input aria-label={`name ${row.id}`} value={row.customer} onChange={(event) => edit(row.id, event.target.value)} onFocus={heard} onBlur={heard} />;
      return <Local rows={own} columns={[{ key: 'customer', header: 'Customer', cell }, { key: 'amount', header: 'Amount', sortable: true }]} />;
    };
    render(<Editable />);
    if (sorted) sortBy('Amount');
    const field = screen.getByLabelText<HTMLInputElement>('name 1');
    act(() => field.focus());
    for (const text of ['O', 'Of', 'Ofi']) {
      fireEvent.change(field, { target: { value: text } });
      expect(document.activeElement).toBe(field);
    }
    expect(field.value).toBe('Ofi');
    expect(order()).toBe(sorted ? '3142' : '1234');
    expect(heard).toHaveBeenCalledTimes(1); // the focus() above, and nothing from the rows that moved
    act(() => field.blur());
    expect(heard).toHaveBeenCalledTimes(2);
  });

  it('keeps the focus when the rows go back to their own order', () => {
    const cell = (row: Invoice) => <input aria-label={`name ${row.id}`} defaultValue={row.customer} />;
    const name = { key: 'customer', header: 'Customer', cell } as const;
    const view = render(<Local columns={[name, { key: 'amount', header: 'Amount', sortable: true }]} />);
    sortBy('Amount');
    act(() => screen.getByLabelText('name 1').focus());
    view.rerender(<Local columns={[name]} />);
    expect(order()).toBe('1234');
    expect(document.activeElement).toBe(screen.getByLabelText('name 1'));
  });

  describe('with the focus in a field of a paged and sorted table', () => {
    const N = (id: number, amount: number): Invoice => ({ id, customer: `c${id}`, amount, due: '2026-01-01' });
    const paged = [N(1, 30), N(2, 10), N(3, 20), N(4, 40)];
    const heard = vi.fn();
    const cell = (row: Invoice) => <input aria-label={`name ${row.id}`} defaultValue={row.customer} onFocus={() => heard('focus')} onBlur={() => heard('blur')} />;
    const Paged = (props: { rows: readonly Invoice[] }) => <Local pageSize={2} columns={[{ key: 'customer', header: 'Customer', cell }, { key: 'amount', header: 'Amount', sortable: true }]} {...props} />;
    /** Sorted by amount, with the focus in the field of row 2. A browser refuses the focus in a hidden row, and jsdom does not. */
    const start = () => {
      heard.mockClear();
      const native = HTMLElement.prototype.focus;
      const focus = vi.spyOn(HTMLElement.prototype, 'focus').mockImplementation(function (this: HTMLElement, options) {
        if (!this.closest('[hidden]')) native.call(this, options);
      });
      const view = render(<Paged rows={paged} />);
      sortBy('Amount');
      expect(order()).toBe('23');
      const field = screen.getByLabelText('name 2');
      act(() => field.focus());
      expect(heard.mock.calls).toEqual([['focus']]);
      focus.mockClear();
      return { view, field, focus };
    };

    it.each([
      ['new rows come first', [N(5, 99), ...paged]],
      ['React moves the row', [...paged].reverse()],
    ])('keeps it when only the place in `rows` crosses the end of the page: %s', (_, next) => {
      const { view, field, focus } = start();
      view.rerender(<Paged rows={next} />);
      expect(order()).toBe('23');
      expect(document.activeElement).toBe(field);
      expect(heard.mock.calls).toEqual([['focus']]);
      expect(focus.mock.calls.at(-1)).toEqual([{ preventScroll: true }]); // the page does not jump to the field
      act(() => field.blur());
      expect(heard.mock.calls).toEqual([['focus'], ['blur']]);
    });

    it.each([
      ['so does its place in `rows`', [N(5, 1), N(6, 2), ...paged]],
      ['its place in `rows` is still in the page', [...paged, N(5, 1), N(6, 2)]],
    ])('tells the application once that the field lost it when the row leaves the page: %s', (_, next) => {
      const { view, field } = start();
      const native = vi.fn();
      field.addEventListener('blur', native);
      view.rerender(<Paged rows={next} />);
      expect(order()).toBe('56');
      expect(field.closest('tr')?.hidden).toBe(true);
      expect(document.activeElement).toBe(document.body);
      expect(heard.mock.calls).toEqual([['focus'], ['blur']]);
      expect(native).toHaveBeenCalledTimes(1);
    });
  });

  it('keeps the caret of a contenteditable cell', () => {
    const cell = (row: Invoice) => <div contentEditable suppressContentEditableWarning tabIndex={0} aria-label={`note ${row.id}`}>hello</div>;
    const own: LocalTableProps<Invoice>['columns'] = [{ key: 'note', header: 'Note', cell }, { key: 'amount', header: 'Amount', sortable: true }];
    const view = render(<Local columns={own} />);
    sortBy('Amount');
    const note = screen.getByLabelText('note 1');
    act(() => note.focus());
    const selection = document.getSelection()!;
    selection.setBaseAndExtent(note.firstChild!, 4, note.firstChild!, 2);
    view.rerender(<Local columns={own} rows={[{ ...A, id: 5 }, ...rows]} />);
    expect(document.activeElement).toBe(note);
    expect([selection.anchorNode, selection.anchorOffset, selection.focusNode, selection.focusOffset]).toEqual([note.firstChild, 4, note.firstChild, 2]);
  });

  it('leaves the announcement of another table when its own rows change', () => {
    const Two = (props: { second: readonly Invoice[] }) => <><Local /><Local id="second" caption="Second" rows={props.second} /></>;
    const view = render(<Two second={rows} />);
    const sortIn = (name: string, column: string) => fireEvent.click(within(screen.getByRole('table', { name })).getByRole('button', { name: column }));
    sortIn('Second', 'Amount');
    const later = Date.now() + 120_000;
    vi.spyOn(Date, 'now').mockReturnValue(later);
    sortIn('Invoices', 'Customer');
    view.rerender(<Two second={[...rows].reverse()} />);
    expect(document.querySelector('.table-live')?.textContent).toBe('Sort by Customer: ascending');
  });

  it('goes back to the order of the rows when the sorted column leaves', () => {
    const view = render(<Local />);
    sortBy('Amount');
    view.rerender(<Local columns={columns.slice(0, 1)} />);
    expect(order()).toBe('1234');
  });

  it('pages the sorted rows and goes back to the first page on a new sort', () => {
    const onPage = vi.fn();
    render(<Local pageSize={3} onPage={onPage} />);
    expect(order()).toBe('123');
    expect(fireEvent.click(link('Next'))).toBe(false); // no navigation
    expect(order()).toBe('4');
    expect(link('2').getAttribute('aria-current')).toBe('page');
    expect(link('Next').getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(link('Next'));
    sortBy('Amount');
    expect(order()).toBe('314');
    fireEvent.click(link('2'));
    expect(order()).toBe('2');
    expect(onPage.mock.calls).toEqual([[{ page: 2 }], [{ page: 1 }], [{ page: 2 }]]);
    // Ctrl+click is for the browser. Heard after everyone else; jsdom cannot open the tab.
    let stopped = true;
    window.addEventListener('click', (event) => { stopped = event.defaultPrevented; event.preventDefault(); }, { once: true });
    fireEvent.click(link('1'), { ctrlKey: true });
    expect(stopped).toBe(false);
    expect(order()).toBe('2');
  });

  it('keeps the selection itself: rows, header box, bar and count', async () => {
    const onSelectionChange = vi.fn();
    const view = render(
      <StrictMode>
        <Local selectable defaultSelectedKeys={['2']} onSelectionChange={onSelectionChange} bulkActions={(keys) => <i>{keys.join()}</i>} labels={{ selectAll: 'All', selectRow: (key) => `Row ${key}`, selected: 'chosen' }} />
      </StrictMode>,
    );
    await settled();
    expect(bar().hidden).toBe(false);
    expect(bar().textContent).toBe('1 chosen2');
    expect(box('All').indeterminate).toBe(true);
    fireEvent.click(box('Row 3'));
    expect(onSelectionChange).toHaveBeenLastCalledWith({ keys: ['2', '3'] });
    expect(bar().textContent).toBe('2 chosen2,3');
    expect(box('Row 3').closest('tr')?.getAttribute('aria-selected')).toBe('true');
    fireEvent.click(box('All'));
    expect(onSelectionChange).toHaveBeenLastCalledWith({ keys: ['1', '2', '3', '4'] });
    expect(box('All')).toMatchObject({ checked: true, indeterminate: false });
    fireEvent.click(box('All'));
    expect(bar().hidden).toBe(true);
    expect(onSelectionChange).toHaveBeenCalledTimes(3);
    view.unmount();
  });

  it('selects only the current page from the header', () => {
    const onSelectionChange = vi.fn();
    render(<Local selectable pageSize={3} onSelectionChange={onSelectionChange} />);
    fireEvent.click(box('Select all'));
    expect(onSelectionChange).toHaveBeenLastCalledWith({ keys: ['1', '2', '3'] });
    fireEvent.click(link('2'));
    // The header box follows the page: nothing on this one is selected.
    expect(box('Select all')).toMatchObject({ checked: false, indeterminate: true });
  });

  it('obeys selectedKeys, also when the application refuses a change', () => {
    const onSelectionChange = vi.fn();
    const view = render(<Local selectable selectedKeys={['1']} onSelectionChange={onSelectionChange} />);
    fireEvent.click(box('Select 2'));
    expect(onSelectionChange).toHaveBeenCalledExactlyOnceWith({ keys: ['1', '2'] });
    expect(box('Select 2').checked).toBe(false);
    expect(box('Select 2').closest('tr')?.getAttribute('aria-selected')).toBe('false');
    expect(bar().textContent).toContain('1 selected');
    view.rerender(<Local selectable selectedKeys={['3', '4']} onSelectionChange={onSelectionChange} />);
    expect(['1', '3', '4'].map((key) => box(`Select ${key}`).checked)).toEqual([false, true, true]);
    expect(bar().textContent).toContain('2 selected');
    view.rerender(<Local selectable selectedKeys={[]} onSelectionChange={onSelectionChange} />);
    expect(bar().hidden).toBe(true);
    expect(onSelectionChange).toHaveBeenCalledTimes(1);
  });
});

describe('remote table', () => {
  it('reports the sort and never moves a row', () => {
    const onSort = vi.fn();
    const view = render(<Remote onSort={onSort} />);
    expect(table().dataset['tkTable']).toBe('remote');
    sortBy('Amount');
    sortBy('Amount');
    expect(order()).toBe('1234');
    expect(onSort.mock.calls).toEqual([[{ column: 'amount', direction: 'ascending' }], [{ column: 'amount', direction: 'descending' }]]);
    expect(ariaSort('Amount')).toBe('descending');
    view.rerender(<Remote onSort={onSort} rows={[B, D, A, C]} />);
    expect(order()).toBe('2413');
    expect(ariaSort('Amount')).toBe('descending');
  });

  it('shows the sort it is given', () => {
    const view = render(<Remote sort={{ column: 'amount', direction: 'descending' }} />);
    expect(ariaSort('Amount')).toBe('descending');
    sortBy('Customer');
    expect([ariaSort('Customer'), ariaSort('Amount')]).toEqual(['none', 'descending']);
    view.rerender(<Remote sort={null} />);
    expect(ariaSort('Amount')).toBe('none');
  });

  it('turns pages through the application', () => {
    const onPage = vi.fn();
    const Pages = () => {
      const [page, setPage] = useState(1);
      return <Remote page={page} pageCount={9} pageHref={(n) => `/invoices/${n}`} onPage={(detail) => { onPage(detail); setPage(detail.page); }} labels={{ previous: 'Back', next: 'On', pages: 'Invoice pages' }} />;
    };
    render(<Pages />);
    const nav = screen.getByRole('navigation', { name: 'Invoice pages' });
    expect(nav.dataset['tkFor']).toBe('invoices');
    expect(nav.textContent).toBe('Back12…9On');
    expect(link('9').getAttribute('href')).toBe('/invoices/9');
    expect(link('Back').getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(link('Back'));
    fireEvent.click(link('On'));
    fireEvent.click(link('On'));
    fireEvent.click(link('On'));
    expect(nav.textContent).toBe('Back12345…9On');
    expect(nav.querySelectorAll('[aria-current="page"]')).toHaveLength(1);
    expect(link('4').getAttribute('aria-current')).toBe('page');
    fireEvent.click(link('9'));
    expect(link('On').getAttribute('aria-disabled')).toBe('true');
    expect(nav.textContent).toBe('Back1…89On');
    expect(onPage.mock.calls.map(([detail]) => detail.page)).toEqual([2, 3, 4, 9]);
    expect(order()).toBe('1234');
  });

  it('stays on the page of the application when it refuses the new one', () => {
    render(<Remote page={2} pageCount={3} />);
    fireEvent.click(link('3'));
    expect(link('2').getAttribute('aria-current')).toBe('page');
    expect(link('3').hasAttribute('aria-current')).toBe(false);
    expect(link('Next').getAttribute('aria-disabled')).toBe('false');
  });

  it('counts only the rows on the screen after a new page', async () => {
    const onSelectionChange = vi.fn();
    const view = render(<Remote selectable rows={[A, B]} onSelectionChange={onSelectionChange} />);
    fireEvent.click(box('Select all'));
    view.rerender(<Remote selectable rows={[C, D]} onSelectionChange={onSelectionChange} />);
    await settled();
    expect(bar().hidden).toBe(true);
    expect(box('Select all').checked).toBe(false);
    expect(onSelectionChange).toHaveBeenCalledTimes(1);
  });

  it('ignores the events of a table inside a cell', () => {
    const onSort = vi.fn();
    render(<Remote onSort={onSort} columns={[{ key: 'x', header: 'x', cell: () => <u>in</u> }]} rows={[A]} />);
    act(() => void screen.getByText('in').dispatchEvent(new CustomEvent('tupik:sort', { bubbles: true, detail: { column: 'x', direction: 'none' } })));
    expect(onSort).not.toHaveBeenCalled();
  });
});

it('checks the props of each mode and of each column', () => {
  interface Rich { id: number; note?: string; paid: boolean | null; badge: ReactElement; at: Date; tags: string[]; owner: { name: string }; due: string | Date }
  const rich = { rows: [] as Rich[], rowKey: 'id' } as const;
  // Never rendered: the types are the test.
  const typed = () => [
    <DataTable {...base} remote sort={undefined} page={undefined} onSort={undefined} caption={undefined} />,
    // @ts-expect-error pageCount belongs to a remote table
    <DataTable {...base} pageCount={3} />,
    // @ts-expect-error pageSize belongs to a local table
    <DataTable {...base} remote pageSize={3} />,
    // @ts-expect-error a key that is not a field needs a cell
    <DataTable<Invoice> {...base} columns={[{ key: 'nope', header: 'Nope' }]} />,
    <DataTable<Rich> {...rich} columns={[{ key: 'id', header: '1' }, { key: 'note', header: '2' }, { key: 'paid', header: '3' }, { key: 'badge', header: '4' }]} />,
    <DataTable<Rich> {...rich} columns={[{ key: 'at', header: 'At', cell: (row) => row.at.toISOString() }, { key: 'tags', header: 'Tags', cell: (row) => row.tags.join() }]} />,
    // @ts-expect-error a date needs a cell
    <DataTable<Rich> {...rich} columns={[{ key: 'at', header: 'At' }]} />,
    // @ts-expect-error a list needs a cell
    <DataTable<Rich> {...rich} columns={[{ key: 'tags', header: 'Tags' }]} />,
    // @ts-expect-error an object needs a cell
    <DataTable<Rich> {...rich} columns={[{ key: 'owner', header: 'Owner' }]} />,
    // @ts-expect-error a field that may be a date needs a cell
    <DataTable<Rich> {...rich} columns={[{ key: 'due', header: 'Due' }]} />,
  ];
  expect(typed).toBeTypeOf('function');
});
