# @tupik/ui-react

The React layer of [`@tupik/ui`](https://github.com/CodeHamper/tupikjs/tree/main/packages/ui): typed components and hooks over
the same CSS and the same scripts. It copies no style, and it works with server rendering,
`StrictMode` and the Next.js App Router.

For everything that is only markup (buttons, cards, badges, fields) write the classes of `@tupik/ui` in your JSX. This package
covers what React and the scripts have to agree on (loading, modals, toasts, form errors, events and the data table), and the parts
whose state belongs in your tree: tabs, menu, combobox, date field and masked input. It runs on Preact too.

The package is in `0.x`: a minor release may change its API, and the changelog lists every change.

Documentation: [tupik.org/docs/ui-react](https://tupik.org/docs/ui-react/)

## Install

```bash
npm install @tupik/ui @tupik/ui-react
```

`react` 18.2 or later is a peer dependency. `react-dom` is an optional one: the package never imports it, but your application
needs it to render. The module starts with `'use client'`.

### Preact

Point `react` to `preact/compat` in the bundler; there is nothing else to change. In Vite, `@preact/preset-vite` already does it, and
without it:

```js
// vite.config.js
export default {
  resolve: {
    alias: {
      'react/jsx-runtime': 'preact/jsx-runtime',
      'react-dom': 'preact/compat',
      react: 'preact/compat',
    },
    dedupe: ['preact'],
  },
};
```

The tests run on both.

## Next.js App Router

```tsx
// app/layout.tsx: a Server Component
import '@tupik/ui/css';
import './globals.css';
import type { ReactNode } from 'react';
import { TupikUiProvider } from '@tupik/ui-react';

// Before the first paint, so a saved dark theme does not flash.
const theme = `try{var t=localStorage.getItem('tupik-theme');if(t==='light'||t==='dark'||t==='auto')document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-theme="auto" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: theme }} />
      </head>
      <body>
        <TupikUiProvider>{children}</TupikUiProvider>
      </body>
    </html>
  );
}
```

`suppressHydrationWarning` is for the `data-theme` the inline script changes. Under a content security policy, give that script
your nonce. In Vite or another bundler, import the CSS in the entry file and put the provider around the application.

Functions do not cross from a Server Component to a client one. A page with a `DataTable` fetches the rows on the server and
passes them to a component of yours, with `'use client'`, that has the columns:

```tsx
// app/invoices/invoices-table.tsx
'use client';
import { DataTable, type DataTableColumn } from '@tupik/ui-react';

export interface Invoice { id: number; customer: string; cents: number }

const columns: DataTableColumn<Invoice>[] = [
  { key: 'customer', header: 'Customer', sortable: true },
  {
    key: 'cents',
    header: 'Amount',
    sortable: true,
    className: 'num',
    cell: (row) => `$${(row.cents / 100).toFixed(2)}`,
    sortValue: (row) => row.cents,
  },
];

export function InvoicesTable({ invoices }: { invoices: Invoice[] }) {
  return <DataTable caption="Invoices" columns={columns} rows={invoices} rowKey="id" pageSize={20} selectable responsive />;
}
```

## CSS and Tailwind CSS v3

Import `@tupik/ui/css`, or `@tupik/ui/css/base` and the groups you use (`actions`, `forms`, `navigation`, `overlays`, `data`...).
Everything in it is in cascade layers:

```css
@layer tk.tokens, tk.base, tk.layout, tk.components, tk.motion, tk.utilities;
```

CSS outside any layer wins over all of them, whatever the import order. Tailwind v3 writes its output outside layers, with two
effects:

- Its utilities win over the components: `className="btn mt-[7px]"` works.
- **Its reset (Preflight) wins too**, and takes the background and the padding out of `.btn`. Turn it off, since `tk.base`
  already has a reset, and turn off `container`, a class both have:

```js
// tailwind.config.js
module.exports = {
  content: ['./app/**/*.{ts,tsx}'],
  corePlugins: { preflight: false, container: false },
};
```

If other parts of the application need Preflight, put it in a layer that comes before `tk`. Declare the order in the first
CSS that loads:

```css
@layer reset, tk;
@layer reset { @tailwind base; }
@tailwind components;
@tailwind utilities;
```

Where both have a utility of the same name (`mt-8`, `flex`), the one of Tailwind applies. To avoid the overlap, import the
groups you need and leave `@tupik/ui/css/utilities` out, or give Tailwind a `prefix`.

## Scripts

`TupikUiProvider` imports `@tupik/ui/js` after hydration. The script runs once per page, with any number of providers, under
`StrictMode` and with two copies of this package. `@tupik/ui/js/data` is a script of its own, and `DataTable` imports it where
there is a table: other pages do not download it. Pass `data` to the provider to have it from the start.

An application that already loads the scripts can go on doing it: a script that is on the page is not loaded again. Import it as a
module, or make sure a `<script>` tag runs before hydration. Two tags, or a tag that arrives later, are not detected.

| Export | What it does |
| --- | --- |
| `TupikUiProvider` | Loads the base script, and the one of the table with `data` |
| `useTupikUiStatus()` | `{ ready, error }` of the nearest provider |
| `useTupikUI()` | `window.TupikUI`, or `null` until it is ready |
| `useTupikUiScripts({ base?, data? })` | Loads what you ask for, without a provider; answers `{ ready, error }` |
| `loadTupikUi()`, `loadTupikUiData()` | The same, as promises, for code outside components |

`error` is the first failure among the scripts that were asked for, and stays until that script loads. The success of one does not
hide the failure of the other.

What the server renders is complete: the rows, the first page, the selection and the links of a table are in the HTML. Only the
behaviour waits for the scripts. Before they arrive a page link navigates to its `href`.

## Toasts

```tsx
toast('Invoice sent', { tone: 'success' }); // success, danger, warning, info or neutral
toast('Connection lost', { tone: 'danger', timeoutMs: 0 }); // stays until the person closes it
```

It dispatches `tk:toast` on the document. A toast sent before the script is ready waits for it.

## Modal and ConfirmDialog

```tsx
const [open, setOpen] = useState(false);

<Modal
  open={open}
  onClose={() => setOpen(false)}
  title="Rename project"
  autofocus="[name=name]"
  footer={
    <>
      <button className="btn" type="button" data-close="">Cancel</button>
      <button className="btn btn-primary" form="rename">Save name</button>
    </>
  }
>
  <form id="rename" className="field" onSubmit={rename}>
    <label className="label" htmlFor="name">Project name</label>
    <input className="input" id="name" name="name" />
  </form>
</Modal>

<ConfirmDialog
  open={deleting}
  onClose={() => setDeleting(false)}
  onConfirm={remove}
  title="Delete Boa Massa Bakery?"
  description="The 12 open invoices will be cancelled. This cannot be undone."
  confirmLabel="Delete customer"
/>
```

- It is a `<dialog class="modal">` opened with `showModal()`. The browser holds the focus; `ui.js` places it, gives it back and
  closes on the backdrop.
- `onClose(returnValue)` runs when the person closes it: Esc, the backdrop, a `data-close` button. The value is the one of the button
  (`data-close="later"`, or `value` in a `<form method="dialog">`), and empty for the other ways. Closing through `open` does not
  call it. If `open` stays `true`, the dialog opens again.
- The ×, the `data-close` buttons and Esc work even if `ui.js` did not load. The backdrop needs the script.
- `autofocus` is a selector or a ref; `data-autofocus` on the element does the same. `confirm` (`data-confirm`) starts the focus on
  Cancel. The other props go to the `<dialog>`.
- `className="drawer"`, `"drawer drawer-start"` or `"sheet"` changes the shape. Without a `title`, pass an `aria-label`.
- `ConfirmDialog` stays open after `onConfirm`, so a request can run with `busy`. Set `open` to `false` when it is done.
  `busy` turns off only the main button: Cancel, Esc and the backdrop still call `onClose` while the request runs, so cancel the request
  there or keep `open` as it is.

## Tabs, Menu, Combobox and DateField

`@tupik/ui/js` drives the same parts in plain HTML by writing on the elements. In a component tree that competes with the renderer,
so here the state is of the component and the script leaves them alone. They need only the CSS, and work before the script loads.

```tsx
<Tabs
  aria-label="Customer"
  items={[
    { value: 'data', label: 'Data', content: <CustomerData /> },
    { value: 'invoices', label: 'Invoices', content: <Invoices /> },
  ]}
/>

<Menu
  label="Actions"
  align="end"
  items={[
    { label: 'Edit', onSelect: () => setEditing(true) },
    { label: 'Open the store', href: '/store' },
    { type: 'separator' },
    { label: 'Delete', danger: true, onSelect: () => setDeleting(true) },
  ]}
/>

<label className="label" htmlFor="city">City</label>
<Combobox id="city" name="city" options={cities} value={city} onValueChange={setCity} />

<label className="label" htmlFor="due">Due date</label>
<DateField id="due" name="due" value={due} onValueChange={setDue} min="2026-01-01" disabledDays={[0, 6]} />
```

`Tabs`, `Combobox` and `DateField` take `value` with `onValueChange`, or `defaultValue` to keep the state themselves.

| Component | Props of its own | Keyboard |
| --- | --- | --- |
| `Tabs` | `items` (`value`, `label`, `content?`, `disabled?`), `pills`, `orientation`, `activation`, `keepMounted` | Arrows, Home, End. With `activation="manual"` they only move the focus |
| `Menu` | `label`, `items` (actions, `separator`, `label`), `align`, `up`, `buttonClassName`, `disabled` | Arrows, Home, End, first letter, Esc |
| `Combobox` | `options` (`value`, `label`, `keywords?`, `disabled?`), `onSearch`, `remote`, `busy`, `labels` | Arrows, Enter, Esc |
| `DateField` | `min`, `max`, `disabledDays`, `disabledDates`, `weekStart`, `lang`, `labels` | Arrows, Home, End, Page Up and Down, with Shift for years |

- **Tabs** mounts only the content of the open tab; `keepMounted` keeps the others, with their state. Without `content` in any item
  it renders only the list. Name it with `aria-label` or `aria-labelledby`.
- **Menu** closes and gives the focus back to its button before `onSelect` runs, so a `Modal` opened there gives it back to the same
  place. For a client-side router, use `href` and call `event.preventDefault()` in `onSelect`. An icon-only `label` needs an `aria-label`.
- **Combobox** has one value, and what is typed only filters, ignoring accents: leaving the field without choosing puts the last choice
  back, and erasing the text chooses `null`. With `remote` nothing is filtered: `onSearch(text)` runs on every change, so wait a little
  before you ask the server. `name` goes to a hidden field with the `value`; `setErrors` does not find a hidden field, so show the
  message in a `data-error-for` slot or with `aria-invalid`.
- **DateField** is `<input type="date">` with the calendar over it; the value is always `YYYY-MM-DD`. A blocked day typed by hand makes the
  field invalid. Without the popover API, and on the server, it is the field of the browser.
- `Combobox`, `DateField` and `MaskedInput` pass `ref` and the other props to the `<input>`. The label and the hint are markup of yours.

## MaskedInput

```tsx
<label className="label" htmlFor="phone">Phone</label>
<MaskedInput id="phone" name="phone" mask="phone" value={phone} onValueChange={setPhone} />
// shows (11) 98765-4321, and phone is '11987654321'
```

| `mask` | Shows | `value` |
| --- | --- | --- |
| `phone` | `(11) 98765-4321`, `(11) 3333-4444` | `11987654321` |
| `cpf` | `123.456.789-09` | `12345678909` |
| `cnpj` | `12.ABC.345/01DE-35` | `12ABC34501DE35` |
| `cep` | `01310-100` | `01310100` |
| `currency` | `1.234,56` | `123456`, in cents |

- `onValueChange(value, formatted)` gives both texts. A form sends the formatted one; `masks.cpf.clean(text)` takes the punctuation out.
- The caret stays where the person is editing, and Backspace goes over the punctuation.
- `phone` takes `+55` out of a pasted number. `cnpj` accepts the letters of the numbers issued since July 2026.
- `currency` is typed from the cents up, without the symbol and with no negative amounts. Pass `value` in minor units (`String(cents)`), never
  with a decimal point. A pasted `1234` is 12,34.
- A mask only shapes the text. It does not check verification digits or whether the value is complete: validate that in your schema.
- For others: `patternMask('AAA-0*00')` (`0` digit, `A` letter, `*` either), `currencyMask({ decimals, decimal, group })`, or an object with
  `clean` and `format`. Create it outside the component.

## Form errors

```tsx
const form = useRef<HTMLFormElement>(null);
const { setErrors, clearErrors } = useFormErrors(form);

async function save(event: FormEvent<HTMLFormElement>) {
  event.preventDefault();
  const response = await fetch('/customers', { method: 'POST', body: new FormData(event.currentTarget) });
  if (response.ok) return clearErrors();
  const errors = formErrorsFrom(await response.json().catch(() => null)); // a 502 may answer with HTML
  if (errors) setErrors(errors);
  else toast('Could not save', { tone: 'danger' });
}
```

`setErrors` takes an object, a `Map` or pairs of field name and message (or messages). It marks the field, links the message
and moves the focus, as `window.TupikUI.setErrors` does. Do not control `aria-invalid` and `aria-describedby` of those fields from React
at the same time.

`formErrorsFrom(body)` reads `errors` from the body of a 400 or 422: messages by field, or a list of
`{ pointer | path | field | name, message }`. The answer of a Tupik route that refuses its input is one of these. It returns `null` when there are none.
It runs only in the browser: the module is `'use client'`, so a Server Action cannot call it. Return the body from the action and read
it in the component.

## Events

```tsx
useTupikEvent('tk:copy', ({ text }) => track('copy', text.length));
useTupikEvent('tk:otp-complete', ({ value }) => verify(value), { target: box }); // only from inside this ref
```

`detail` is typed by the name of the event: `tk:toast`, `tk:copy`, `tk:otp-complete`, `tk:tags`, `tk:files-rejected`, `tk:command`,
`tk:tree-select`, `tk:tree-toggle`, `tk:resize`, `tupik:sort`, `tupik:selection` and `tupik:page`.

## DataTable

`DataTable` writes the markup of `table[data-tk-table]`, and `@tupik/ui/js/data` sorts, selects and announces.

**Local**, the default: `rows` has everything. The script sorts the rows on the page, and `pageSize` shows a part at a time.

**Remote**: `rows` is one page of the server. Nothing is sorted or cut in the browser, and the events ask for new rows:

```tsx
<DataTable
  remote
  caption="Invoices"
  columns={columns}
  rows={data.rows}
  rowKey="id"
  sort={query.sort}
  page={query.page}
  pageCount={data.pageCount}
  busy={loading}
  onSort={(sort) => setQuery({ sort, page: 1 })}
  onPage={({ page }) => setQuery({ ...query, page })}
/>
```

A column is `{ key, header, cell?, sortable?, sortValue?, align?, label?, className? }`. `cell` can be left out only when `key` is a
field of the row with a text, a number, a boolean or an element. A `Date`, a list or an object needs a `cell`, and the compiler checks it. `sortValue` gives the local sort a number or an ISO date when the cell has text for people.

| Prop | |
| --- | --- |
| `columns`, `rows`, `rowKey` | Required. `rowKey` is a field or a function |
| `caption`, `aria-label`, `aria-labelledby` | Name of the table |
| `density`, `stickyHeader`, `stickyColumn`, `responsive` | Layout. `stickyColumn` is the `key` of a column |
| `empty`, `busy`, `footer` | No rows, loading, and what goes next to the pagination |
| `selectable`, `selectedKeys`, `defaultSelectedKeys`, `onSelectionChange({ keys })` | Selection, controlled or not |
| `bulkActions` | Content of the bar that shows up with a selection; a function receives the keys |
| `onSort({ column, direction })`, `onPage({ page })` | `direction` is `ascending`, `descending` or `none` |
| `pageSize` | Local only |
| `page`, `pageCount`, `sort` | Remote only |
| `pageHref` | Address of a page. Default: `?page=<n>` |
| `labels` | Every text, in English by default: `selectAll`, `selectRow(key)`, `selected`, `pages`, `previous`, `next`, `sortedAscending`, `sortedDescending`, `sortedNone` |

To know before using it:

- The selection is what is in the table. After a new remote page `onSelectionChange` reports the keys of that page: to select across
  pages, join them with yours and pass `selectedKeys`.
- The script has no pagination for a local table, so `DataTable` does that part: every row is in the page, and the ones of other pages
  are `hidden`. For thousands of rows, use `remote`. A new local sort goes back to page 1.
- When `rows` changes in a sorted local table, the script sorts again, with no `tupik:sort` event and no new announcement. A field with
  the focus in a cell keeps it, with the caret. If its row goes to another page, the field loses the focus and its `onBlur` runs. The
  sort goes through a click on the header button, and that click bubbles: an `onClick` on an element around the table hears it
  (`event.nativeEvent.isTrusted` is `false`), and a menu open elsewhere on the page closes. Keep the same row objects between renders
  (`useMemo`) to avoid needless sorts.
- One `tr` per row: detail rows are not supported.

## Limits

- The other special fields (one-time code, tags, files, stepper) and the command palette have no component: write the markup of the
  [Tupik UI docs](https://tupik.org/ui/docs/) and the script takes care of it. The ones that the script draws add elements of their own: do not change the children of that element from React. A field that enters the page later is drawn
  when the person first touches it; `document.dispatchEvent(new Event('tk:init'))` in an effect draws it at once.
- The default texts are in English. Pass `labels`, `closeLabel` and `cancelLabel` in other languages.
- The tests run in jsdom, with the real scripts of `@tupik/ui`, on React and on Preact.

## Development

```bash
pnpm --filter @tupik/ui-react... build
pnpm --filter @tupik/ui-react test
```

## License

MIT
