// @vitest-environment node
import { useRef } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { ConfirmDialog, DataTable, Modal, TupikUiProvider, loadTupikUi, toast, useFormErrors, useTupikEvent, useTupikUI, useTupikUiStatus } from '../src/index.js';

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

it('does nothing, or says why, when the browser parts are called on a server', async () => {
  expect(() => toast('Hi')).not.toThrow();
  await expect(loadTupikUi()).rejects.toThrow('only in the browser');
});
