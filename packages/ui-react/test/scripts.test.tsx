import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { StrictMode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const runs = vi.hoisted(() => ({ base: 0, data: 0, fail: false, failData: false }));
const api = { setErrors: vi.fn(), clearErrors: vi.fn() };

/** A page where nothing was loaded: new copies of the package and of the scripts, which count how often they run. */
async function freshPage() {
  vi.resetModules();
  Reflect.deleteProperty(window, 'TupikUI');
  Reflect.deleteProperty(document, 'tkData');
  Reflect.deleteProperty(globalThis, Symbol.for('@tupik/ui-react.loads'));
  Object.assign(runs, { base: 0, data: 0, fail: false, failData: false });
  vi.doMock('@tupik/ui/js', () => {
    runs.base += 1;
    if (runs.fail) throw new Error('offline');
    Object.assign(window, { TupikUI: api });
    return {};
  });
  vi.doMock('@tupik/ui/js/data', () => {
    runs.data += 1;
    if (runs.failData) throw new Error('no table');
    Object.assign(document, { tkData: true });
    return {};
  });
  return import('../src/index.js');
}

let ui: Awaited<ReturnType<typeof freshPage>>;
beforeEach(async () => {
  ui = await freshPage();
});

describe('loading the scripts', () => {
  it('runs the base script once under StrictMode, with many components asking, and says when it is ready', async () => {
    const imports = vi.fn();
    const Status = () => {
      const { ready } = ui.useTupikUiStatus();
      const tupik = ui.useTupikUI();
      imports(tupik);
      return <p>{ready && tupik === api ? 'ready' : 'waiting'}</p>;
    };
    render(<StrictMode><ui.TupikUiProvider><Status /></ui.TupikUiProvider><ui.TupikUiProvider /></StrictMode>);
    expect(screen.getByText('waiting')).toBeTruthy();
    expect(imports).toHaveBeenLastCalledWith(null);
    await screen.findByText('ready');
    expect(runs).toMatchObject({ base: 1, data: 0 });
  });

  it('asks for each script a single time, whoever asks and however often', async () => {
    // Counted on the shared record, since the module cache would hide a second import().
    const loads: Record<string, unknown> = {};
    const asked: string[] = [];
    Object.assign(globalThis, {
      [Symbol.for('@tupik/ui-react.loads')]: new Proxy(loads, { set: (target, key, value) => (asked.push(String(key)), Reflect.set(target, key, value)) }),
    });
    render(<StrictMode><ui.TupikUiProvider data><ui.TupikUiProvider data /></ui.TupikUiProvider></StrictMode>);
    await act(() => Promise.all([ui.loadTupikUi(), ui.loadTupikUiData()]));
    expect(asked.sort()).toEqual(['base', 'data']);
    expect(runs).toMatchObject({ base: 1, data: 1 });
  });

  it('a second copy of the package reuses the load of the first', async () => {
    await ui.loadTupikUi();
    vi.resetModules();
    const copy = await import('../src/index.js');
    expect(copy).not.toBe(ui);
    await copy.loadTupikUi();
    expect(runs.base).toBe(1);
  });

  it('uses the scripts the application already loaded', async () => {
    Object.assign(window, { TupikUI: api });
    Object.assign(document, { tkData: true });
    const { result } = renderHook(() => ui.useTupikUiScripts({ data: true }));
    await waitFor(() => expect(result.current.ready).toBe(true));
    expect(runs).toMatchObject({ base: 0, data: 0 });
  });

  it('loads the data script only when asked, and without the base one if so', async () => {
    const { result } = renderHook(() => ui.useTupikUiScripts({ base: false, data: true }));
    await waitFor(() => expect(result.current.ready).toBe(true));
    expect(runs).toMatchObject({ base: 0, data: 1 });
  });

  it('reports a failure and tries again for the next component', async () => {
    runs.fail = true;
    const first = renderHook(() => ui.useTupikUiScripts());
    await waitFor(() => expect(first.result.current.error).toBeInstanceOf(Error));
    expect(first.result.current.ready).toBe(false);
    first.unmount();
    // The application recovers: this time the script is there.
    Object.assign(window, { TupikUI: api });
    const second = renderHook(() => ui.useTupikUiScripts());
    await waitFor(() => expect(second.result.current).toEqual({ ready: true, error: null }));
  });

  it('keeps the failure of the base script when the one of the table loads later', async () => {
    runs.fail = true;
    const { result } = renderHook(() => ui.useTupikUiScripts({ data: true }));
    await waitFor(() => expect(result.current.error).toBeInstanceOf(Error));
    await act(() => ui.loadTupikUiData());
    const { error } = result.current;
    expect(error).toBeInstanceOf(Error);
    // The table has its script: this failure is not about it.
    const onlyData = renderHook(() => ui.useTupikUiScripts({ base: false, data: true }));
    expect(onlyData.result.current).toEqual({ ready: true, error: null });
    // Whoever asks for the base script tries again, and only its success takes the error out.
    Object.assign(window, { TupikUI: api });
    await act(() => ui.loadTupikUi());
    expect(result.current).toEqual({ ready: true, error: null });
  });

  it('tells about the failure of the table only to whoever asked for it', async () => {
    runs.failData = true;
    const base = renderHook(() => ui.useTupikUiScripts());
    const both = renderHook(() => ui.useTupikUiScripts({ data: true }));
    await waitFor(() => expect(both.result.current.error).toBeInstanceOf(Error));
    await waitFor(() => expect(base.result.current).toEqual({ ready: true, error: null }));
    expect(both.result.current.ready).toBe(false);
  });

  it('a modal closes with its buttons when the script failed', async () => {
    runs.fail = true;
    const onClose = vi.fn();
    render(<ui.ConfirmDialog open title="Delete?" confirmLabel="Delete" onClose={onClose} onConfirm={() => undefined} />);
    await act(() => ui.loadTupikUi().catch(() => undefined));
    fireEvent.click(screen.getByText('Cancel'));
    await waitFor(() => expect(onClose).toHaveBeenCalledExactlyOnceWith(''));
    await waitFor(() => expect(document.querySelector('dialog')?.open).toBe(true)); // `open` is still true
    fireEvent.click(screen.getByLabelText('Close'));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(2));
  });

  it('refuses a script that leaves no API behind', async () => {
    vi.doMock('@tupik/ui/js', () => ({}));
    await expect(ui.loadTupikUi()).rejects.toThrow('window.TupikUI is missing');
  });
});

describe('toast', () => {
  const heard = () => {
    const details: unknown[] = [];
    const listen = (event: Event) => details.push((event as CustomEvent).detail);
    document.addEventListener('tk:toast', listen);
    return { details, stop: () => document.removeEventListener('tk:toast', listen) };
  };

  it('dispatches tk:toast on the document with only the options given', () => {
    Object.assign(window, { TupikUI: api });
    const { details, stop } = heard();
    ui.toast('Saved', { tone: 'success', timeoutMs: 0 });
    ui.toast('Plain');
    stop();
    expect(details).toEqual([{ message: 'Saved', tone: 'success', timeoutMs: 0 }, { message: 'Plain' }]);
  });

  it('waits for the script, so an early message is not lost', async () => {
    const { details, stop } = heard();
    ui.toast('Early');
    expect(details).toEqual([]);
    await waitFor(() => expect(details).toEqual([{ message: 'Early' }]));
    stop();
    expect(runs.base).toBe(1);
  });
});
