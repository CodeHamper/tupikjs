import { useId, useReducer, useRef, useState, type ComponentProps, type MouseEvent as ReactMouseEvent, type ReactElement, type ReactNode } from 'react';
import type { PageDetail, SelectionDetail, SortDetail } from './events.js';
import { classes, useBrowserLayoutEffect, useLatest } from './internal.js';
import { useTupikUiScripts } from './scripts.js';

interface ColumnBase<Row> {
  readonly header: ReactNode;
  /** Puts a sort button in the header. */
  readonly sortable?: boolean | undefined;
  /** Local sort: the value to compare, when the text of the cell is not enough (a date, a status). */
  readonly sortValue?: ((row: Row) => string | number) | undefined;
  readonly align?: 'start' | 'center' | 'end' | undefined;
  /** Name of the column in the blocks of a phone (`responsive`). Default: `header`, when it is a text. */
  readonly label?: string | undefined;
  /** Classes of the header and of every cell: `num` for amounts. */
  readonly className?: string | undefined;
}

/** What a cell shows as it is. A date, a list or an object needs a `cell`. */
type Shown = string | number | bigint | boolean | null | undefined | ReactElement;
/** The fields of the row a cell shows as they are. */
type ShownKey<Row> = { [Key in keyof Row & string]-?: Row[Key] extends Shown ? Key : never }[keyof Row & string];

/**
 * A column. `cell` may be left out when `key` is a field of the row with a text, a number, a boolean or an element: the cell
 * shows its value. Any other field, such as a `Date`, needs a `cell`.
 */
export type DataTableColumn<Row> =
  | (ColumnBase<Row> & { readonly key: ShownKey<Row>; readonly cell?: ((row: Row) => ReactNode) | undefined })
  | (ColumnBase<Row> & { readonly key: string; readonly cell: (row: Row) => ReactNode });

/** Every text the table writes. The defaults are in English. */
export interface DataTableLabels {
  /** The box in the header. Default: `Select all`. */
  readonly selectAll?: string | undefined;
  /** The box of a row. Default: `Select` and the key. */
  readonly selectRow?: ((key: string) => string) | undefined;
  /** After the number in the bar of selected rows. Default: `selected`. */
  readonly selected?: ReactNode;
  /** Name of the pagination. Default: `Pages`. */
  readonly pages?: string | undefined;
  /** Default: `Previous`. */
  readonly previous?: ReactNode;
  /** Default: `Next`. */
  readonly next?: ReactNode;
  /** What a screen reader hears after a sort; `{column}` is the text of the header. Default: `Sort by {column}: ascending`. */
  readonly sortedAscending?: string | undefined;
  readonly sortedDescending?: string | undefined;
  readonly sortedNone?: string | undefined;
}

/** Props of both modes. */
export interface DataTableBaseProps<Row> {
  readonly columns: readonly DataTableColumn<Row>[];
  readonly rows: readonly Row[];
  /** A field of the row, or a function, that tells one row from the others. */
  readonly rowKey: (keyof Row & string) | ((row: Row) => string | number);
  /** Name of the table for screen readers. Leave it out only with an `aria-labelledby`. */
  readonly caption?: ReactNode;
  readonly id?: string | undefined;
  /** Classes of the table, next to `table`: `table-hover`, `table-striped`. */
  readonly className?: string | undefined;
  readonly 'aria-label'?: string | undefined;
  readonly 'aria-labelledby'?: string | undefined;
  readonly density?: 'default' | 'compact' | undefined;
  /** The header stays while the rows scroll: limit the height of the `.table-wrap` with `wrapClassName`. */
  readonly stickyHeader?: boolean | undefined;
  /** The `key` of the column that stays in a horizontal scroll. */
  readonly stickyColumn?: string | undefined;
  /** Each row becomes a block on a phone. */
  readonly responsive?: boolean | undefined;
  readonly wrapClassName?: string | undefined;
  /** Shown in the place of the rows when there are none. */
  readonly empty?: ReactNode;
  /** The rows are being loaded (`aria-busy`). */
  readonly busy?: boolean | undefined;
  /** Puts a box in each row and one in the header. */
  readonly selectable?: boolean | undefined;
  /** Selected keys, controlled: a box only stays changed if the new keys come back here. */
  readonly selectedKeys?: readonly string[] | undefined;
  /** Keys selected at first, when the table keeps the selection itself. */
  readonly defaultSelectedKeys?: readonly string[] | undefined;
  /** The person changed a box. `keys` has the selected rows that are in the table now, in the order on the screen. */
  readonly onSelectionChange?: ((detail: SelectionDetail) => void) | undefined;
  /** Actions of the bar that shows up while there is a selection. */
  readonly bulkActions?: ReactNode | ((keys: readonly string[]) => ReactNode) | undefined;
  /** The person sorted by a column. */
  readonly onSort?: ((detail: SortDetail) => void) | undefined;
  /** The person changed the page. */
  readonly onPage?: ((detail: PageDetail) => void) | undefined;
  /** Address of a page, for a new tab and for whoever has no JavaScript. Default: `?page=<n>`. */
  readonly pageHref?: ((page: number) => string) | undefined;
  /** Goes next to the pagination, in a `.card-footer`: a count, for instance. */
  readonly footer?: ReactNode;
  readonly labels?: DataTableLabels | undefined;
}

/** Every row is here: the script sorts them, and the table shows `pageSize` at a time. */
export interface LocalTableProps<Row> extends DataTableBaseProps<Row> {
  readonly remote?: false | undefined;
  /** Rows in a page. Without it, all of them and no pagination. */
  readonly pageSize?: number | undefined;
  readonly page?: never;
  readonly pageCount?: never;
  readonly sort?: never;
}

/** The rows are one page of the server: the table says what was asked, and the application brings the new rows. */
export interface RemoteTableProps<Row> extends DataTableBaseProps<Row> {
  readonly remote: true;
  /** The current page, from 1. */
  readonly page?: number | undefined;
  /** Without it, or with 1, there is no pagination. */
  readonly pageCount?: number | undefined;
  /** The current sort, controlled. Without it the header keeps what the person chose. */
  readonly sort?: SortDetail | null | undefined;
  readonly pageSize?: never;
}

export type DataTableProps<Row> = LocalTableProps<Row> | RemoteTableProps<Row>;

const SORTED = 'th[aria-sort="ascending"], th[aria-sort="descending"]';

const plain = (value: unknown): ReactNode => (value === null || value === undefined ? null : typeof value === 'object' ? (value as ReactNode) : String(value));

/** First, last and the neighbours of the current page. `null` is a gap; the script needs the two ends to turn off previous and next. */
function pageList(page: number, count: number): (number | null)[] {
  const list: (number | null)[] = [];
  let last = 0;
  for (let n = 1; n <= count; n += 1) {
    if (n !== 1 && n !== count && Math.abs(n - page) > 1) continue;
    // A gap of one page is that page.
    if (n - last === 2) list.push(n - 1);
    else if (n - last > 2) list.push(null);
    list.push(n);
    last = n;
  }
  return list;
}

/** `rows` is `before` with rows taken out: what is left is still in order. */
function onlyRemoved<Row>(rows: readonly Row[], before: readonly Row[]): boolean {
  let at = 0;
  for (const row of before) if (at < rows.length && Object.is(rows[at], row)) at += 1;
  return at === rows.length;
}

const FOCUS_EVENTS = ['focus', 'focusin', 'blur', 'focusout'] as const;

/**
 * A row that moves loses the focus it has inside. Gives it back, with the caret, and the application does not hear that it left.
 * `move` also has to leave each row shown or hidden as it will stay: a hidden row refuses the focus. When the focus cannot go back,
 * the field did lose it, and the application hears so.
 */
function keepFocus(body: HTMLElement, move: () => void): void {
  const focused = document.activeElement as HTMLElement | null;
  if (!body.contains(focused)) return move();
  const caret = document.getSelection();
  const { anchorNode, anchorOffset = 0, focusNode, focusOffset = 0 } = caret ?? {};
  const hush = (event: Event): void => event.stopImmediatePropagation();
  for (const name of FOCUS_EVENTS) window.addEventListener(name, hush, true);
  try {
    move();
    focused?.focus({ preventScroll: true });
    // An input keeps its own caret. In a `contenteditable` it is the selection of the page, which the move took away.
    if (anchorNode && focusNode && focused?.contains(anchorNode) && focused.contains(focusNode)) caret?.setBaseAndExtent(anchorNode, anchorOffset, focusNode, focusOffset);
  } finally {
    for (const name of FOCUS_EVENTS) window.removeEventListener(name, hush, true);
  }
  if (document.activeElement === focused) return;
  focused?.dispatchEvent(new FocusEvent('blur'));
  focused?.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
}

/** How long, in ms, new rows keep what was announced: enough for the ones the sort itself brings. */
const ANNOUNCED = 1000;
/** When the person last sorted a table. One for the page, like the region of the announcements: the tables share it. */
let sortedAt = -Infinity;

const setAttribute = (element: Element, name: string, value: string | null): void => {
  if (element.getAttribute(name) === value) return;
  if (value === null) element.removeAttribute(name);
  else element.setAttribute(name, value);
};

/**
 * A row that React shows or hides only when it creates it; from then on `cut` does. React would go by the order of `rows`, and hide for
 * a moment a row that stays on the screen of a sorted table: enough to lose the focus.
 */
function Line(props: ComponentProps<'tr'>): ReactElement {
  const [first] = useState(props.hidden);
  return <tr {...props} hidden={first} />;
}

/**
 * A typed `table[data-tk-table]`. It writes the markup and `@tupik/ui/js/data` does the rest: sorts the rows of a local table,
 * keeps the selection, the header box, the bar and the announcements. The state goes up through `onSort`, `onSelectionChange` and
 * `onPage`. With `remote` nothing is sorted or cut here: the application answers the events with new `rows`.
 *
 * New `rows` in a sorted local table are sorted again through a click of the component on the header button. That click bubbles
 * like any other: an `onClick` on an element around the table hears it. A field with the focus in a cell keeps it, and gets a `blur`
 * if its row goes to another page.
 */
export function DataTable<Row>(props: DataTableProps<Row>): ReactElement {
  const { columns, rows, rowKey, caption, className, density, stickyHeader, stickyColumn, responsive, wrapClassName, empty, busy, bulkActions, footer, labels = {} } = props;
  const { selectable = false, selectedKeys, defaultSelectedKeys, pageHref = (n: number) => `?page=${n}` } = props;
  const remote = props.remote === true;
  const autoId = useId();
  const id = props.id ?? `${autoId}table`;
  const table = useRef<HTMLTableElement>(null);
  const nav = useRef<HTMLElement>(null);
  const [ownKeys, setOwnKeys] = useState<readonly string[]>(defaultSelectedKeys ?? []);
  const [ownPage, setOwnPage] = useState(1);
  // The script writes in the DOM; a new commit puts back what the props say.
  const [, settle] = useReducer((count: number) => count + 1, 0);
  useTupikUiScripts({ base: false, data: true });

  const selected = new Set(selectedKeys ?? ownKeys);
  const keyOf = (row: Row): string => String(typeof rowKey === 'function' ? rowKey(row) : row[rowKey]);
  const keys = rows.map(keyOf);
  const pageSize = remote || props.pageSize === undefined ? 0 : Math.max(1, Math.floor(props.pageSize));
  const pageCount = remote ? (props.pageCount ?? 1) : pageSize ? Math.max(1, Math.ceil(rows.length / pageSize)) : 1;
  const page = Math.min(Math.max(1, remote ? (props.page ?? 1) : ownPage), pageCount);
  const outside = (index: number): boolean => pageSize > 0 && Math.floor(index / pageSize) !== page - 1;
  const sort = remote ? props.sort : undefined;

  const goTo = (next: number): void => {
    if (next === page || next < 1 || next > pageCount) return;
    if (!remote) setOwnPage(next);
    props.onPage?.({ page: next });
  };

  // An event this component caused is not news for anyone.
  const quiet = useRef(false);
  const quietly = (action: () => void): void => {
    quiet.current = true;
    try {
      action();
    } finally {
      quiet.current = false;
    }
  };

  const latest = useLatest({ props, goTo, remote });
  useBrowserLayoutEffect(() => {
    const element = table.current;
    if (!element) return;
    const on = <T,>(name: string, react: (detail: T) => void): (() => void) => {
      const listen = (event: Event): void => {
        if (event.target !== element) return; // a table inside a cell
        if (quiet.current) return event.stopPropagation();
        react((event as CustomEvent<T>).detail);
        settle();
      };
      element.addEventListener(name, listen);
      return () => element.removeEventListener(name, listen);
    };
    const off = [
      on<SortDetail>('tupik:sort', (detail) => {
        sortedAt = Date.now();
        latest.current.props.onSort?.(detail);
        // The first rows of the new order are in the first page.
        if (!latest.current.remote) latest.current.goTo(1);
      }),
      on<{ keys: readonly (string | undefined)[] }>('tupik:selection', (detail) => {
        const chosen = detail.keys.filter((key) => key !== undefined);
        setOwnKeys(chosen);
        latest.current.props.onSelectionChange?.({ keys: chosen });
      }),
      on<PageDetail>('tupik:page', (detail) => latest.current.goTo(detail.page)),
    ];
    return () => off.forEach((stop) => stop());
  }, [latest]);

  /** Hides the rows of other pages, by the order on the screen: React only knows the order of `rows`. Says if a row changed. */
  const cut = (body: HTMLTableSectionElement): boolean => {
    const wrong = [...body.rows].filter((row, index) => row.dataset['key'] !== undefined && row.hidden !== outside(index));
    for (const row of wrong) row.hidden = !row.hidden;
    return wrong.length > 0;
  };

  /** The script moved the rows and React does not know: keeps both in agreement when the rows change. Says if `cut` changed a row. */
  const before = useRef(rows);
  const arrange = (element: HTMLTableElement, body: HTMLTableSectionElement): boolean => {
    let changed = false;
    const reorder = (move: () => void): void =>
      keepFocus(body, () => {
        move();
        changed = cut(body);
      });
    const known = before.current;
    before.current = rows;
    const th = element.tHead?.querySelector(SORTED);
    if (!th) {
      const byKey = new Map([...body.rows].map((row) => [row.dataset['key'], row]));
      const wanted = keys.flatMap((key) => byKey.get(key) ?? []);
      if (wanted.some((row, index) => body.rows[index] !== row)) reorder(() => body.append(...wanted));
    } else if (!onlyRemoved(rows, known)) {
      // New rows in a sorted table: the script sorts again, with no event and nothing new to announce. The rows may be the answer
      // to a sort of now, in this table or in another: what it announced stays, since the script writes the region again.
      const heard = Date.now() - sortedAt < ANNOUNCED ? document.querySelector('.table-live')?.textContent : '';
      const direction = th.getAttribute('aria-sort') as 'ascending' | 'descending';
      const said = element.getAttribute(`data-live-${direction}`);
      element.setAttribute(`data-live-${direction}`, heard ?? '');
      th.setAttribute('aria-sort', direction === 'descending' ? 'ascending' : 'none');
      reorder(() => quietly(() => th.querySelector<HTMLElement>('.th-sort')?.click()));
      setAttribute(element, `data-live-${direction}`, said);
    }
    return changed;
  };

  // After every commit, not only when a prop changes: what differs may be only the DOM.
  useBrowserLayoutEffect(() => {
    const element = table.current;
    const body = element?.tBodies[0];
    if (!element || !body) return;
    let changed = false;
    // With no rows there is nothing to arrange, but the next ones are all new.
    if (!remote && rows.length) changed = arrange(element, body);
    else before.current = rows;
    changed = cut(body) || changed;

    let box: HTMLInputElement | null = null;
    for (const row of selectable ? body.rows : []) {
      if (row.dataset['key'] === undefined) continue;
      box = row.querySelector<HTMLInputElement>('[data-tk-select]');
      const checked = selected.has(row.dataset['key']);
      if (box && box.checked !== checked) {
        box.checked = checked;
        changed = true;
      }
    }
    // The way to tell the script that boxes or hidden rows changed: the count, the bar and the header box follow.
    if (changed) quietly(() => box?.dispatchEvent(new Event('change', { bubbles: true })));

    if (sort !== undefined) {
      for (const button of element.querySelectorAll<HTMLElement>('thead .th-sort')) {
        const th = button.closest('th');
        if (th) setAttribute(th, 'aria-sort', sort && sort.column === button.dataset['sort'] ? sort.direction : 'none');
      }
    }
    for (const link of nav.current?.querySelectorAll<HTMLElement>('.page-link') ?? []) {
      const to = link.dataset['page'];
      if (to === 'prev') setAttribute(link, 'aria-disabled', String(page <= 1));
      else if (to === 'next') setAttribute(link, 'aria-disabled', String(page >= pageCount));
      else setAttribute(link, 'aria-current', Number(to) === page ? 'page' : null);
    }
  });

  /** Pages of a local table: the script leaves these links to the browser. */
  const turn = (event: ReactMouseEvent, to: number): void => {
    if (remote || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    goTo(to);
  };
  const step = (name: 'prev' | 'next', to: number, text: ReactNode): ReactElement => (
    <a className="page-link" data-page={name} aria-disabled={to < 1 || to > pageCount} href={pageHref(Math.min(Math.max(to, 1), pageCount))} onClick={(event) => turn(event, to)}>
      {text}
    </a>
  );
  const pagination = pageCount > 1 && (
    <nav ref={nav} className="pagination" data-tk-for={id} aria-label={labels.pages ?? 'Pages'}>
      {step('prev', page - 1, labels.previous ?? 'Previous')}
      {pageList(page, pageCount).map((n, index) =>
        n === null ? (
          <span key={`gap-${index}`} aria-hidden="true">…</span>
        ) : (
          <a key={n} className="page-link" data-page={n} aria-current={n === page ? 'page' : undefined} href={pageHref(n)} onClick={(event) => turn(event, n)}>
            {n}
          </a>
        ),
      )}
      {step('next', page + 1, labels.next ?? 'Next')}
    </nav>
  );

  const cellProps = (column: DataTableColumn<Row>) => ({
    className: column.className,
    'data-align': column.align === 'start' ? undefined : column.align,
    'data-sticky-col': column.key === stickyColumn ? '' : undefined,
  });

  return (
    <>
      {selectable && (
        <div className="table-bulk-bar" data-tk-for={id} hidden>
          <span className="grow"><strong data-selected-count="">0</strong> {labels.selected ?? 'selected'}</span>
          {typeof bulkActions === 'function' ? bulkActions(keys.filter((key) => selected.has(key))) : bulkActions}
        </div>
      )}
      <div className={classes('table-wrap', wrapClassName)}>
        <table
          ref={table}
          id={id}
          className={classes('table', className)}
          aria-label={props['aria-label']}
          aria-labelledby={props['aria-labelledby']}
          aria-busy={busy || undefined}
          data-tk-table={remote ? 'remote' : ''}
          data-density={density === 'compact' ? 'compact' : undefined}
          data-sticky-header={stickyHeader ? '' : undefined}
          data-responsive={responsive ? '' : undefined}
          data-live-ascending={labels.sortedAscending}
          data-live-descending={labels.sortedDescending}
          data-live-none={labels.sortedNone}
        >
          {caption !== undefined && <caption className="sr-only">{caption}</caption>}
          <thead>
            <tr>
              {selectable && (
                <th scope="col"><input className="checkbox" type="checkbox" data-tk-select="" aria-label={labels.selectAll ?? 'Select all'} /></th>
              )}
              {columns.map((column) => (
                <th key={column.key} scope="col" {...cellProps(column)} aria-sort={!column.sortable ? undefined : sort?.column === column.key ? sort.direction : 'none'}>
                  {column.sortable ? <button className="th-sort" type="button" data-sort={column.key}>{column.header}</button> : column.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => {
              const key = keys[index] ?? '';
              return (
                <Line key={key} data-key={key} hidden={outside(index)} aria-selected={selectable ? selected.has(key) : undefined}>
                  {selectable && (
                    <td><input className="checkbox" type="checkbox" data-tk-select="" defaultChecked={selected.has(key)} aria-label={labels.selectRow?.(key) ?? `Select ${key}`} /></td>
                  )}
                  {columns.map((column) => (
                    <td
                      key={column.key}
                      {...cellProps(column)}
                      data-label={column.label ?? (typeof column.header === 'string' ? column.header : undefined)}
                      data-sort-value={column.sortValue?.(row)}
                    >
                      {column.cell ? column.cell(row) : plain(row[column.key as keyof Row])}
                    </td>
                  ))}
                </Line>
              );
            })}
            {!rows.length && empty !== undefined && (
              <tr><td colSpan={columns.length + (selectable ? 1 : 0)}>{empty}</td></tr>
            )}
          </tbody>
        </table>
      </div>
      {footer !== undefined ? <div className="card-footer justify-between"><span className="text-sm text-muted">{footer}</span>{pagination}</div> : pagination}
    </>
  );
}
