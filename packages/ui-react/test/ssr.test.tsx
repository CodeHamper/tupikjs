// @vitest-environment node
import { useRef } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { Combobox, ConfirmDialog, DataTable, DateField, MaskedInput, Menu, Modal, Tabs, TupikUiProvider, loadTupikUi, toast, useFormErrors, useTupikEvent, useTupikUI, useTupikUiStatus } from '../src/index.js';

const rows = [{ id: 1, name: 'Ana' }, { id: 2, name: 'Bia' }, { id: 3, name: 'Caio' }];

function Page() {
  const form = useRef<HTMLFormElement>(null);
  useFormErrors(form);
  useTupikEvent('tk:copy', () => undefined);
  return (
    <form ref={form}>
      <p>{`${useTupikUI() === null} ${useTupikUiStatus().ready}`}</p>
      <Modal open title="Edit" onClose={() => undefined}>Body</Modal>
      <ConfirmDialog open title="Delete" confirmLabel="Delete" onClose={() => undefined} onConfirm={() => undefined} />
      <DataTable id="people" columns={[{ key: 'name', header: 'Name', sortable: true }]} rows={rows} rowKey="id" pageSize={2} selectable defaultSelectedKeys={['2']} />
    </form>
  );
}

it('renders on a server with no window or document, with no warning', () => {
  expect(typeof window).toBe('undefined');
  expect(typeof document).toBe('undefined');
  const error = vi.spyOn(console, 'error');
  const html = renderToString(<TupikUiProvider data><Page /></TupikUiProvider>);
  expect(error).not.toHaveBeenCalled();
  expect(html).toContain('true false');
  // A dialog that is open in the HTML would not be modal.
  expect(html.match(/<dialog[^>]*>/g)).toHaveLength(2);
  expect(html).not.toMatch(/<dialog[^>]* open/);
  // The table is complete before any script: rows, first page, selection and links.
  expect(html).toMatch(/<table[^>]* id="people"[^>]* data-tk-table=""/);
  expect(html).toMatch(/<tr data-key="2" aria-selected="true">.*?<input[^>]* checked=""/);
  expect(html).toContain('<tr data-key="3" hidden=""');
  expect(html).toContain('href="?page=2"');
});

it('renders the parts with state of their own closed, linked and with their values', () => {
  const error = vi.spyOn(console, 'error');
  const html = renderToString(
    <>
      <Tabs aria-label="Views" items={[{ value: 'a', label: 'A', content: 'first' }, { value: 'b', label: 'B', content: 'second' }]} defaultValue="b" />
      <Menu label="Actions" items={[{ label: 'Edit' }]} />
      <Combobox aria-label="City" name="city" options={[{ value: 'rec', label: 'Recife' }]} defaultValue="rec" />
      <DateField aria-label="Due" defaultValue="2026-03-10" />
      <MaskedInput aria-label="ZIP" mask="cep" defaultValue="01310100" />
    </>,
  );
  expect(error).not.toHaveBeenCalled();
  expect(html).toContain('second');
  expect(html).not.toContain('first');
  expect(html).toMatch(/role="menu"[^>]* hidden=""/);
  expect(html).toMatch(/role="listbox"[^>]* hidden=""/);
  expect(html).toContain('value="Recife"');
  expect(html).toContain('<input type="hidden" name="city" value="rec"/>');
  expect(html).toContain('value="01310-100"');
  // Only the browser knows whether it can open the calendar.
  expect(html).not.toContain('date-field-button');
});

it('does nothing, or says why, when the browser parts are called on a server', async () => {
  expect(() => toast('Hi')).not.toThrow();
  await expect(loadTupikUi()).rejects.toThrow('only in the browser');
});
