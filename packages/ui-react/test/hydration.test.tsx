import { act, fireEvent, screen } from '@testing-library/react';
import { StrictMode, useState } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { DataTable, Modal, TupikUiProvider, loadTupikUi, loadTupikUiData } from '../src/index.js';

const rows = [{ id: 1, name: 'Caio' }, { id: 2, name: 'Ana' }, { id: 3, name: 'Bia' }];

function Page() {
  const [open, setOpen] = useState(true);
  return (
    <TupikUiProvider data>
      <DataTable columns={[{ key: 'name', header: 'Name', sortable: true }]} rows={rows} rowKey="id" pageSize={2} selectable defaultSelectedKeys={['2']} />
      <Modal open={open} onClose={() => setOpen(false)} title="Welcome" />
    </TupikUiProvider>
  );
}

it('takes over the HTML of the server without a mismatch, then opens, selects, sorts and pages', async () => {
  const error = vi.spyOn(console, 'error');
  const mismatch = vi.fn();
  const root = document.body.appendChild(document.createElement('div'));
  root.innerHTML = renderToString(<StrictMode><Page /></StrictMode>);
  const table = root.querySelector('table');
  const app = await act(async () => hydrateRoot(root, <StrictMode><Page /></StrictMode>, { onRecoverableError: mismatch }));
  await act(() => Promise.all([loadTupikUi(), loadTupikUiData()]));
  expect(mismatch).not.toHaveBeenCalled();
  expect(error).not.toHaveBeenCalled();
  expect(root.querySelector('table')).toBe(table);
  expect(root.querySelector('dialog')?.open).toBe(true);
  expect(root.querySelector('[data-selected-count]')?.textContent).toBe('1');
  fireEvent.click(screen.getByText('Name'));
  expect([...root.querySelectorAll<HTMLElement>('tr[data-key]')].map((row) => `${row.dataset['key']}${row.hidden ? '-' : '+'}`)).toEqual(['2+', '3+', '1-']);
  act(() => app.unmount());
  root.remove();
});
