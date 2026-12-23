import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { createRef, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { describe, expect, it, vi } from 'vitest';
import { Button, CommandPalette, DateField, Sheet, Text, ToastProvider, filterCommands, ptBRMessages, useToast } from '../src/index.js';
import type { DateFieldProps, DatePickerRenderProps, FocusTarget, SheetProps, ToastApi, ToastOptions } from '../src/index.js';
import { onPlatform, renderUi } from './helpers.js';

/**
 * jsdom runs no CSS animation: this is the end of the entrance, when the modal becomes the active one. jsdom has no
 * AnimationEvent either, so React listens to the prefixed name.
 */
function finishOpening(): void {
  for (const element of document.querySelectorAll('[class*="animationDuration"]')) {
    fireEvent(element, new Event('webkitAnimationEnd', { bubbles: true }));
  }
}

describe('Sheet', () => {
  const sheet = (props: Partial<SheetProps> = {}): React.ReactElement => (
    <Sheet open title="Filters" description="Orders of this month" onClose={() => undefined} {...props}>
      <Text>Content</Text>
    </Sheet>
  );

  it('renders nothing while closed', () => {
    renderUi(sheet({ open: false }));
    expect(screen.queryByText('Content')).toBeNull();
  });

  it('is a modal dialog with the title as its name, and takes the focus', async () => {
    renderUi(sheet({ testID: 'filters' }));
    finishOpening();
    const dialog = await screen.findByRole('dialog', { name: 'Filters' });
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(within(dialog).getByRole('heading', { name: 'Filters' })).toBeTruthy();
    await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));
  });

  it('closes with the button, the area outside and Escape', () => {
    const onClose = vi.fn();
    renderUi(sheet({ onClose }));
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    fireEvent.click(screen.getByTestId('sheet-backdrop'));
    finishOpening();
    fireEvent.keyUp(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it('ignores a press outside when it would lose work', () => {
    const onClose = vi.fn();
    renderUi(sheet({ onClose, dismissOnBackdrop: false, testID: 'form' }));
    fireEvent.click(screen.getByTestId('form-backdrop'));
    expect(onClose).not.toHaveBeenCalled();
  });

  it('keeps the area outside away from assistive technology', () => {
    renderUi(sheet());
    expect(screen.getAllByRole('button')).toHaveLength(1);
  });

  it('draws the dialog presentation, a footer and content that scrolls by itself', () => {
    renderUi(sheet({ presentation: 'dialog', scroll: false, footer: <Button label="Apply" /> }));
    expect(screen.getByRole('button', { name: 'Apply' })).toBeTruthy();
  });

  it('on native, gives the focus back to what opened it', () => {
    const send = vi.fn();
    Object.assign(AccessibilityInfo, { sendAccessibilityEvent: send });
    const opener = {} as FocusTarget;
    const ref = createRef<FocusTarget>();
    ref.current = opener;
    onPlatform('ios', () => {
      const { rerender } = renderUi(sheet({ returnFocusRef: ref }));
      expect(send).not.toHaveBeenCalledWith(opener, 'focus');
      rerender(sheet({ returnFocusRef: ref, open: false }));
    });
    expect(send).toHaveBeenCalledWith(opener, 'focus');
  });

  it('opens in place with reduced motion', async () => {
    vi.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    renderUi(sheet({ testID: 'panel' }));
    await waitFor(() => expect(screen.getByTestId('panel').style.transform).toBe('translateY(0px)'));
  });
});

describe('toasts', () => {
  function setup(): ToastApi {
    let api: ToastApi | undefined;
    function Probe(): null {
      api = useToast();
      return null;
    }
    renderUi(
      <ToastProvider>
        <Probe />
      </ToastProvider>,
    );
    if (api === undefined) throw new Error('not rendered');
    return api;
  }
  const show = (api: ToastApi, options: ToastOptions): number => {
    let id = 0;
    act(() => {
      id = api.show(options);
    });
    return id;
  };

  it('has the live region on screen before the first message', () => {
    const api = setup();
    const region = screen.getByRole('status');
    expect(region.getAttribute('aria-live')).toBe('polite');
    show(api, { title: 'Order sent', description: 'Number 12' });
    expect(within(region).getByText('Order sent')).toBeTruthy();
    expect(within(region).getByText('Number 12')).toBeTruthy();
  });

  it('leaves after five seconds', async () => {
    vi.useFakeTimers();
    const api = setup();
    show(api, { title: 'Saved' });
    await act(() => vi.advanceTimersByTimeAsync(4900));
    expect(screen.queryByText('Saved')).toBeTruthy();
    await act(() => vi.advanceTimersByTimeAsync(200));
    expect(screen.queryByText('Saved')).toBeNull();
  });

  describe('while the person has it', () => {
    const pass = (ms: number): Promise<void> => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
    /** react-native-web reads the finger from the event, not only its type. */
    const touch = (type: 'touchstart' | 'touchend' | 'touchcancel', target: Element): void => {
      const finger = { identifier: 1, target, pageX: 0, pageY: 0, clientX: 0, clientY: 0, force: 1 };
      const event = new Event(type, { bubbles: true, cancelable: true });
      fireEvent(target, Object.assign(event, { changedTouches: [finger], touches: type === 'touchstart' ? [finger] : [] }));
    };
    const mouse = (type: string, pointerType: string): Event => Object.assign(new Event(type, { bubbles: true }), { pointerType });
    const ways: readonly (readonly [string, (on: Element) => void, (on: Element) => void])[] = [
      ['a finger', (on) => touch('touchstart', on), (on) => touch('touchend', on)],
      ['a finger the system takes away', (on) => touch('touchstart', on), (on) => touch('touchcancel', on)],
      ['a mouse', (on) => fireEvent(on, mouse('pointerover', 'mouse')), (on) => fireEvent(on, mouse('pointerout', 'mouse'))],
      ['the focus', (on) => fireEvent.focusIn(on), (on) => fireEvent.focusOut(on)],
    ];

    it.each(ways)('stays under %s, and then takes the time it had left', async (_name, take, letGo) => {
      vi.useFakeTimers();
      const api = setup();
      show(api, { title: 'Saved' });
      await pass(2000);
      take(screen.getByText('Saved'));
      await pass(60_000);
      expect(screen.queryByText('Saved')).toBeTruthy();
      letGo(screen.getByText('Saved'));
      await pass(2900);
      expect(screen.queryByText('Saved')).toBeTruthy();
      await pass(200);
      expect(screen.queryByText('Saved')).toBeNull();
    });

    it('stays at least one second more after the finger goes up', async () => {
      vi.useFakeTimers();
      const api = setup();
      show(api, { title: 'Saved' });
      await pass(4990);
      touch('touchstart', screen.getByText('Saved'));
      await pass(1000);
      touch('touchend', screen.getByText('Saved'));
      await pass(900);
      expect(screen.queryByText('Saved')).toBeTruthy();
      await pass(200);
      expect(screen.queryByText('Saved')).toBeNull();
    });

    it('waits for the last hold to end', async () => {
      vi.useFakeTimers();
      const api = setup();
      show(api, { title: 'Saved' });
      await pass(0);
      const text = screen.getByText('Saved');
      fireEvent.focusIn(text);
      touch('touchstart', text);
      touch('touchend', text);
      await pass(10_000);
      expect(screen.queryByText('Saved')).toBeTruthy();
      fireEvent.focusOut(text);
      await pass(5100);
      expect(screen.queryByText('Saved')).toBeNull();
    });

    it('is not held by the pointer a browser makes up after a tap', async () => {
      vi.useFakeTimers();
      const api = setup();
      show(api, { title: 'Saved' });
      await pass(0);
      fireEvent(screen.getByText('Saved'), mouse('pointerover', 'touch'));
      await pass(5100);
      expect(screen.queryByText('Saved')).toBeNull();
    });

    it('holds from before the system says how long it stays', async () => {
      vi.useFakeTimers();
      const api = setup();
      show(api, { title: 'Saved' });
      touch('touchstart', screen.getByText('Saved'));
      await pass(60_000);
      expect(screen.queryByText('Saved')).toBeTruthy();
      touch('touchend', screen.getByText('Saved'));
      await pass(4900);
      expect(screen.queryByText('Saved')).toBeTruthy();
      await pass(200);
      expect(screen.queryByText('Saved')).toBeNull();
    });

    it('does not make room for a fourth one: another leaves', () => {
      const api = setup();
      show(api, { title: 'One' });
      show(api, { title: 'Two' });
      show(api, { title: 'Three' });
      touch('touchstart', screen.getByText('One'));
      show(api, { title: 'Four' });
      expect(screen.queryByText('One')).toBeTruthy();
      expect(screen.queryByText('Two')).toBeNull();
    });

    it('makes room when every other is taken too', () => {
      const api = setup();
      for (const title of ['One', 'Two', 'Three']) {
        show(api, { title });
        touch('touchstart', screen.getByText(title));
      }
      show(api, { title: 'Four' });
      expect(screen.queryByText('One')).toBeNull();
      expect(screen.queryByText('Four')).toBeTruthy();
    });
  });

  it('with an action, stays until the person decides', async () => {
    vi.useFakeTimers();
    const undo = vi.fn();
    const api = setup();
    show(api, { title: 'Removed', action: { label: 'Undo', onPress: undo } });
    await act(() => vi.advanceTimersByTimeAsync(60_000));
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(undo).toHaveBeenCalledOnce();
    expect(screen.queryByText('Removed')).toBeNull();
  });

  it('closes by the button and by id, and keeps the three newest', () => {
    const api = setup();
    show(api, { title: 'One' });
    show(api, { title: 'Two' });
    show(api, { title: 'Three' });
    const last = show(api, { title: 'Four', tone: 'danger' });
    expect(screen.queryByText('One')).toBeNull();
    act(() => api.dismiss(last));
    expect(screen.queryByText('Four')).toBeNull();
    fireEvent.click(screen.getAllByRole('button', { name: 'Close' })[0] as HTMLElement);
    expect(screen.queryByText('Two')).toBeNull();
    expect(screen.getByText('Three')).toBeTruthy();
  });

  it('is spoken on iOS', () => {
    const speak = vi.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
    const api = setup();
    onPlatform('ios', () => {
      show(api, { title: 'Saved' });
      show(api, { title: 'Sent', description: 'Number 12' });
    });
    expect(speak.mock.calls).toEqual([['Saved'], ['Sent. Number 12']]);
  });

  it.each([
    ['uses the time Android recommends', () => Promise.resolve(20_000), 20_000],
    ['keeps its own time when Android cannot answer', () => Promise.reject(new Error('no')), 5000],
  ] as const)('%s', async (_, answer, time) => {
    vi.useFakeTimers();
    Object.assign(AccessibilityInfo, { getRecommendedTimeoutMillis: vi.fn(answer) });
    const api = setup();
    onPlatform('android', () => show(api, { title: 'Saved' }));
    await act(() => vi.advanceTimersByTimeAsync(time - 100));
    expect(screen.queryByText('Saved')).toBeTruthy();
    await act(() => vi.advanceTimersByTimeAsync(200));
    expect(screen.queryByText('Saved')).toBeNull();
  });

  it('says what to do when the provider is missing', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    function Orphan(): null {
      useToast();
      return null;
    }
    expect(() => renderUi(<Orphan />)).toThrow(/Put <ToastProvider> inside <ThemeProvider>/);
  });
});

describe('DateField', () => {
  function Controlled({ onChange, value: initial, ...props }: Partial<DateFieldProps>): React.ReactElement {
    const [value, setValue] = useState(initial ?? null);
    return (
      <DateField
        label="Delivery"
        {...props}
        value={value}
        onChange={(next) => {
          setValue(next);
          onChange?.(next);
        }}
      />
    );
  }
  const open = (): void => {
    fireEvent.click(screen.getByRole('button', { name: /^Delivery/ }));
  };

  it('shows the day in the locale and opens at its month', () => {
    renderUi(<Controlled value="2026-12-22" />, { locale: 'pt-BR', messages: ptBRMessages });
    expect(screen.getByRole('button', { name: 'Delivery: 22 de dezembro de 2026' })).toBeTruthy();
    open();
    expect(screen.getByText('dezembro de 2026')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'terça-feira, 22 de dezembro de 2026', pressed: true })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Próximo mês' })).toBeTruthy();
  });

  it('chooses a day in another month and closes', () => {
    const onChange = vi.fn();
    renderUi(<Controlled value="2026-12-22" onChange={onChange} />);
    open();
    fireEvent.click(screen.getByRole('button', { name: 'Next month' }));
    expect(screen.getByText('January 2027')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Previous month' }));
    fireEvent.click(screen.getByRole('button', { name: 'Next month' }));
    fireEvent.click(screen.getByRole('button', { name: 'Monday, January 4, 2027' }));
    expect(onChange).toHaveBeenCalledExactlyOnceWith('2027-01-04');
    expect(screen.getByRole('button', { name: 'Delivery: January 4, 2027' })).toBeTruthy();
  });

  it('blocks days out of the limits, days of the week and months with no day to choose', () => {
    const onChange = vi.fn();
    renderUi(<Controlled value="2026-12-22" min="2026-12-10" max="2026-12-30" disabledDays={[0, 6]} onChange={onChange} />);
    open();
    for (const name of ['Wednesday, December 9, 2026', 'Saturday, December 26, 2026', 'Thursday, December 31, 2026', 'Next month', 'Previous month']) {
      const button = screen.getByRole('button', { name });
      expect(button.getAttribute('aria-disabled'), name).toBe('true');
      fireEvent.click(button);
    }
    expect(onChange).not.toHaveBeenCalled();
  });

  it('clears an optional value, and offers no clearing for a required one', () => {
    const onChange = vi.fn();
    const { unmount } = renderUi(<Controlled value="2026-12-22" onChange={onChange} />);
    open();
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(onChange).toHaveBeenCalledExactlyOnceWith(null);
    unmount();
    renderUi(<Controlled value="2026-12-22" required />);
    open();
    expect(screen.queryByRole('button', { name: 'Clear' })).toBeNull();
  });

  it.each(['2026-02-31', '22/12/2026', '2026-12-22T10:00:00Z', ''])('shows %j as no value and still opens', (value) => {
    renderUi(<Controlled value={value} min="2026-03-02" max="2026-03-20" placeholder="Pick a day" />);
    expect(screen.getByRole('button', { name: 'Delivery: Pick a day' })).toBeTruthy();
    open();
    expect(screen.getByText('March 2026')).toBeTruthy();
  });

  it('shows the error and does not open when disabled', () => {
    renderUi(<Controlled error="Choose a weekday" disabled />);
    expect(screen.getByText('Choose a weekday')).toBeTruthy();
    const button = screen.getByRole('button', { name: 'Delivery: Choose a date' });
    expect(button.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(button);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('hands the choice to the picker of the app, and checks what comes back', () => {
    const onChange = vi.fn();
    let picker: DatePickerRenderProps | undefined;
    const renderPicker = (props: DatePickerRenderProps): null => {
      picker = props;
      return null;
    };
    renderUi(<Controlled value="2026-12-22" min="2026-12-10" onChange={onChange} renderPicker={renderPicker} />);
    expect(picker).toMatchObject({ open: false, value: '2026-12-22', min: '2026-12-10', max: undefined });
    open();
    expect(picker?.open).toBe(true);
    act(() => picker?.onSelect('2026-01-01'));
    expect(onChange).toHaveBeenLastCalledWith('2026-12-10');
    expect(picker?.open).toBe(false);
    act(() => picker?.onSelect('not a day'));
    expect(onChange).toHaveBeenLastCalledWith(null);
    open();
    act(() => picker?.onClose());
    expect(picker?.open).toBe(false);
  });
});

describe('CommandPalette', () => {
  const items = [
    { value: 'orders', label: 'Orders', group: 'Go to' },
    { value: 'billing', label: 'Cobrança', group: 'Go to', keywords: 'invoice' },
    { value: 'new', label: 'New order', group: 'Actions', description: 'Starts empty' },
    { value: 'export', label: 'Export', group: 'Actions', disabled: true },
  ] as const;

  it('finds by every word, whatever the case, the accents and the order', () => {
    const values = (query: string): string[] => filterCommands(items, query).map((item) => item.value);
    expect(values('')).toHaveLength(4);
    expect(values('cobranca')).toEqual(['billing']);
    expect(values('INVOICE')).toEqual(['billing']);
    expect(values('order new')).toEqual(['new']);
    expect(values('go to')).toEqual(['orders', 'billing']);
    expect(values('nothing')).toEqual([]);
  });

  it('groups the items, filters while typing, counts and runs the choice', () => {
    const onSelect = vi.fn();
    const onClose = vi.fn();
    renderUi(<CommandPalette open title="Go to" searchLabel="Search pages" items={items} onSelect={onSelect} onClose={onClose} />);
    expect(screen.getAllByText('Actions')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Export' }));
    expect(onSelect).not.toHaveBeenCalled();
    fireEvent.change(screen.getByRole('textbox', { name: 'Search pages' }), { target: { value: 'new' } });
    expect(screen.getByText('1 result')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Orders' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'New order, Starts empty' }));
    expect(onClose).toHaveBeenCalledOnce();
    expect(onSelect).toHaveBeenCalledExactlyOnceWith('new');
  });

  it('says when nothing matches, and starts empty the next time', () => {
    const palette = (open: boolean): React.ReactElement => (
      <CommandPalette
        open={open}
        title="Go to"
        searchLabel="Search"
        items={items}
        emptyText="No page with this name."
        returnFocusRef={createRef<FocusTarget>()}
        onSelect={() => undefined}
        onClose={() => undefined}
      />
    );
    const { rerender } = renderUi(palette(true));
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'zzz' } });
    expect(screen.getByText('No page with this name.')).toBeTruthy();
    rerender(palette(false));
    rerender(palette(true));
    expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('');
  });
});
