import { act, fireEvent, render, screen } from '@testing-library/react';
import { AccessibilityInfo, Animated, Keyboard } from 'react-native';
import { createRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Button, Input, Screen, Sheet, Skeleton, Switch, Tabs, Text, ThemeProvider, ToastProvider, usePresence, usePressScale, useToast } from '../src/index.js';
import type { FocusTarget, SheetProps, ToastApi } from '../src/index.js';
import { onPlatform, renderUi } from './helpers.js';

/** The library ends every animation at once in a test. Here each one waits until the test ends it. */
interface Running {
  toValue: number;
  native: boolean;
  interaction: boolean | undefined;
  end: () => void;
}
let running: Running[] = [];
const control = (value: unknown, config: { toValue: unknown; useNativeDriver: boolean; isInteraction?: boolean | undefined }): never => {
  let entry: Running | undefined;
  const stop = (): void => {
    running = running.filter((other) => other !== entry);
  };
  return {
    start(done?: (result: { finished: boolean }) => void) {
      entry = {
        toValue: config.toValue as number,
        native: config.useNativeDriver,
        interaction: config.isInteraction,
        end: () => {
          stop();
          (value as Animated.Value).setValue(config.toValue as number);
          done?.({ finished: true });
        },
      };
      running.push(entry);
    },
    stop,
    reset: () => undefined,
  } as never; // the part of CompositeAnimation the package uses
};
const endAll = (): void => act(() => [...running].forEach((animation) => animation.end()));

beforeEach(() => {
  running = [];
  vi.spyOn(Animated, 'timing').mockImplementation(control);
  vi.spyOn(Animated, 'spring').mockImplementation(control as never); // same shape for this use
});

async function withReducedMotion(ui: React.ReactElement): Promise<ReturnType<typeof render>> {
  vi.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
  const result = renderUi(ui);
  await act(async () => undefined);
  running = [];
  return result;
}

describe('usePresence', () => {
  function Box({ visible }: { visible: boolean }): React.ReactElement | null {
    const { mounted, progress } = usePresence(visible);
    return mounted ? <Animated.View testID="box" style={{ opacity: progress }} /> : null;
  }

  it('stays mounted until the exit ends', () => {
    const { rerender } = renderUi(<Box visible />);
    expect(running.map(({ toValue, interaction }) => [toValue, interaction])).toEqual([[1, false]]);
    endAll();
    rerender(<Box visible={false} />);
    expect(screen.getByTestId('box')).toBeTruthy();
    expect(running.map(({ toValue }) => toValue)).toEqual([0]);
    endAll();
    expect(screen.queryByTestId('box')).toBeNull();
  });

  it('comes back when it opens again in the middle of the exit', () => {
    const { rerender } = renderUi(<Box visible />);
    endAll();
    rerender(<Box visible={false} />);
    rerender(<Box visible />);
    expect(running.map(({ toValue }) => toValue)).toEqual([1]);
    endAll();
    expect(screen.getByTestId('box')).toBeTruthy();
  });

  it('starts nothing while it is out, and stops with the unmount', () => {
    const { rerender, unmount } = renderUi(<Box visible={false} />);
    expect(running).toEqual([]);
    rerender(<Box visible />);
    expect(running).toHaveLength(1);
    unmount();
    expect(running).toEqual([]);
  });

  it('uses the native driver outside the web', () => {
    onPlatform('ios', () => renderUi(<Box visible />));
    expect(running[0]?.native).toBe(true);
    renderUi(<Box visible />);
    expect(running[1]?.native).toBe(false);
  });

  it('comes and goes at once with reduced motion', async () => {
    const { rerender } = await withReducedMotion(<Box visible />);
    expect(screen.getByTestId('box').style.opacity).toBe('1');
    rerender(<Box visible={false} />);
    expect(screen.queryByTestId('box')).toBeNull();
    expect(running).toEqual([]);
  });
});

describe('usePressScale', () => {
  function Probe({ to }: { to?: number }): React.ReactElement {
    const { handlers, style } = usePressScale(to);
    return (
      <>
        <Animated.View testID="drawing" style={style} />
        <Button label="In" onPress={handlers.onPressIn} />
        <Button label="Out" onPress={handlers.onPressOut} />
      </>
    );
  }
  const press = (name: string): void => {
    running = [];
    const before = running.length;
    fireEvent.click(screen.getByRole('button', { name }));
    expect(running.length).toBeGreaterThanOrEqual(before);
  };

  it('goes in and comes back', () => {
    renderUi(<Probe to={0.9} />);
    press('In');
    expect(running.map(({ toValue }) => toValue)).toContain(0.9);
    endAll();
    press('Out');
    endAll();
    expect(screen.getByTestId('drawing').style.transform).toBe('scale(1)');
  });

  it('does not go in with reduced motion', async () => {
    await withReducedMotion(<Probe to={0.9} />);
    press('In');
    expect(running.map(({ toValue }) => toValue)).not.toContain(0.9);
  });
});

describe('Sheet on its way out', () => {
  const sheet = (props: Partial<SheetProps> = {}): React.ReactElement => (
    <Sheet open title="Filters" onClose={() => undefined} testID="panel" {...props}>
      <Input label="Name" defaultValue="" />
    </Sheet>
  );

  it('keeps what it had, takes no more presses, and then tells the app', () => {
    const onClose = vi.fn();
    const onClosed = vi.fn();
    const { rerender } = renderUi(sheet({ onClose, onClosed }));
    endAll();
    // The app clears the content when it closes.
    rerender(
      <Sheet open={false} title="" onClose={onClose} onClosed={onClosed} testID="panel">
        {null}
      </Sheet>,
    );
    expect(screen.getByText('Filters')).toBeTruthy();
    expect(screen.getByRole('textbox', { name: 'Name' })).toBeTruthy();
    fireEvent.click(screen.getByTestId('panel-backdrop'));
    expect(onClose).not.toHaveBeenCalled();
    expect(onClosed).not.toHaveBeenCalled();
    endAll();
    expect(screen.queryByText('Filters')).toBeNull();
    expect(onClosed).toHaveBeenCalledOnce();
  });

  it('starts over when it opens again before the exit ends', () => {
    const { rerender } = renderUi(sheet());
    endAll();
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Ana' } });
    rerender(sheet({ open: false }));
    expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('Ana');
    rerender(sheet());
    expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('');
  });

  it('gives the focus back on native only when the modal is gone', () => {
    const send = vi.fn();
    Object.assign(AccessibilityInfo, { sendAccessibilityEvent: send });
    const opener = {} as FocusTarget;
    const ref = createRef<FocusTarget>();
    ref.current = opener;
    onPlatform('ios', () => {
      const { rerender } = renderUi(sheet({ returnFocusRef: ref }));
      endAll();
      rerender(sheet({ returnFocusRef: ref, open: false }));
      expect(send).not.toHaveBeenCalledWith(opener, 'focus');
      endAll();
    });
    expect(send).toHaveBeenCalledWith(opener, 'focus');
  });

  it('comes from below the screen on native, and fades in a browser', () => {
    // jsdom has no layout, so the window has no height until it is given one.
    Object.defineProperty(document.documentElement, 'clientHeight', { value: 800, configurable: true });
    act(() => void window.dispatchEvent(new Event('resize')));
    onPlatform('ios', () => renderUi(sheet({ testID: 'native' })));
    renderUi(sheet({ testID: 'web' }));
    expect(screen.getByTestId('native').style.transform).toBe('translateY(800px)');
    expect(getComputedStyle(screen.getByTestId('native')).opacity).toBe('1');
    expect(screen.getByTestId('web').style.transform).toBe('translateY(64px)');
    expect(screen.getByTestId('web').style.opacity).toBe('0');
  });
});

describe('toasts on their way out', () => {
  let api: ToastApi;
  function Probe(): null {
    api = useToast();
    return null;
  }

  it('leaves the count at once and the screen after the exit', () => {
    renderUi(
      <ToastProvider>
        <Probe />
      </ToastProvider>,
    );
    const undo = { label: 'Undo', onPress: () => undefined };
    act(() => {
      api.show({ title: 'One', action: undo });
      api.show({ title: 'Two' });
      api.show({ title: 'Three', action: undo });
    });
    endAll();
    act(() => void api.show({ title: 'Four', action: undo }));
    // The undo of the first one is still worth more than the oldest message with no action.
    expect(running.filter(({ toValue }) => toValue === 0)).toHaveLength(1);
    expect(screen.getByText('Two')).toBeTruthy();
    endAll();
    expect(screen.queryByText('Two')).toBeNull();
    expect(screen.getByText('One')).toBeTruthy();
    act(() => void api.show({ title: 'Five', action: undo }));
    endAll();
    expect(screen.queryByText('One')).toBeNull();
    expect(screen.getByText('Five')).toBeTruthy();
  });
});

describe('controls that move', () => {
  it('Skeleton does not count as an interaction: its loop never ends', () => {
    renderUi(<Skeleton />);
    const steps = vi.mocked(Animated.timing).mock.calls.map(([, config]) => config.isInteraction);
    expect(steps).toEqual([false, false]);
  });

  it('Switch slides to the new side, and jumps with reduced motion', async () => {
    const control = (value: boolean): React.ReactElement => <Switch label="Updates" value={value} onChange={() => undefined} />;
    const { rerender, unmount } = renderUi(control(false));
    running = [];
    rerender(control(true));
    expect(running.map(({ toValue }) => toValue)).toEqual([1]);
    unmount();
    const reduced = await withReducedMotion(control(false));
    reduced.rerender(control(true));
    expect(running).toEqual([]);
  });

  it('Tabs draws one mark after the measure, and slides it', () => {
    const items = [
      { value: 'a', label: 'A' },
      { value: 'b', label: 'B' },
    ] as const;
    const scrollTo = vi.fn();
    Element.prototype.scroll = scrollTo;
    const tabs = (value: 'a' | 'b', variant: 'underline' | 'segmented'): React.ReactElement => (
      <Tabs label="Letters" items={items} value={value} onChange={() => undefined} variant={variant} />
    );
    const layout = (name: string, x: number): void =>
      act(() => {
        // jsdom has no ResizeObserver: this is where react-native-web leaves the handler for it.
        const tab = screen.getByRole('tab', { name }) as unknown as { __reactLayoutHandler: (event: object) => void };
        tab.__reactLayoutHandler({ nativeEvent: { layout: { x, y: 0, width: 80, height: 44 } } });
      });
    for (const variant of ['underline', 'segmented'] as const) {
      const { rerender, unmount } = renderUi(tabs('a', variant));
      expect(document.querySelector('[role="presentation"]')).toBeNull();
      layout('A', 0);
      layout('B', 100);
      const mark = document.querySelector('[role="presentation"] > div') as HTMLElement;
      expect(mark.style.width).toBe('80px');
      running = [];
      rerender(tabs('b', variant));
      expect(running.map(({ toValue }) => toValue)).toEqual([100]);
      endAll();
      expect(mark.style.transform).toBe('translateX(100px)');
      unmount();
    }
    expect(scrollTo).toHaveBeenCalled();
  });
});

describe('the keyboard', () => {
  type Handler = (event: { endCoordinates: { screenY: number } }) => void;
  let handlers: Record<string, Handler>;
  const remove = vi.fn();
  beforeEach(() => {
    handlers = {};
    remove.mockClear();
    vi.spyOn(Keyboard, 'addListener').mockImplementation(((name: string, handler: Handler) => {
      handlers[name] = handler;
      return { remove };
    }) as never); // only remove() is used
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 60, width: 390, height: 740 } as DOMRect);
  });
  afterEach(() => vi.useRealTimers());
  const open = async (name: string, screenY: number): Promise<void> => {
    act(() => handlers[name]?.({ endCoordinates: { screenY } }));
    // react-native-web measures in a timer.
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
  };

  it.each([
    ['android', 'keyboardDidShow', 'keyboardDidHide'],
    ['ios', 'keyboardWillShow', 'keyboardWillHide'],
  ] as const)('%s: the footer of a Screen goes above it, counting only what it covers', async (os, show, hide) => {
    const { container, unmount } = onPlatform(os, () => renderUi(<Screen footer={<Button label="Send" />} />, { insets: { bottom: 34 } }));
    const root = container.firstElementChild as HTMLElement;
    await open(show, 500);
    expect(getComputedStyle(root).paddingBottom).toBe('300px');
    await open(show, 900);
    expect(getComputedStyle(root).paddingBottom).toBe('0px');
    await open(hide, 0);
    expect(getComputedStyle(root).paddingBottom).toBe('0px');
    unmount();
    expect(remove).toHaveBeenCalledTimes(2);
  });

  it('is left to the scroll view on iOS, and to the browser on the web', () => {
    onPlatform('ios', () => renderUi(<Screen />));
    renderUi(<Screen footer={<Button label="Send" />} />);
    expect(Object.keys(handlers)).toEqual([]);
  });

  it('pushes the toasts up', async () => {
    onPlatform('android', () =>
      render(
        <ThemeProvider scheme="light" insets={{ bottom: 20 }}>
          <ToastProvider>
            <Text>App</Text>
          </ToastProvider>
        </ThemeProvider>,
      ),
    );
    const region = screen.getByRole('status');
    expect(getComputedStyle(region).bottom).toBe('36px');
    await open('keyboardDidShow', 500);
    expect(getComputedStyle(region).bottom).toBe('316px');
  });
});

