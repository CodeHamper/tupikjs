import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { createRef, useState } from 'react';
import { AccessibilityInfo, I18nManager } from 'react-native';
import { describe, expect, it, vi } from 'vitest';
import type { Mock } from 'vitest';
import {
  Avatar,
  Badge,
  Button,
  Checkbox,
  CommandPalette,
  DateField,
  Divider,
  EmptyState,
  Input,
  ListItem,
  ProgressBar,
  Screen,
  Select,
  Stepper,
  Switch,
  Tabs,
  Text,
} from '../src/index.js';
import type { IconDrawing, SelectProps, StepperProps, TextInputRef } from '../src/index.js';
import { initialsOf } from '../src/components/Avatar.js';
import { onPlatform, renderUi } from './helpers.js';

/** Draws the name of each icon, so a test can find it. */
const icons = ({ name }: IconDrawing): React.ReactElement => <i data-icon={name} />;
const icon = (name: string): Element | null => document.querySelector(`[data-icon="${name}"]`);
const spoken = (): ReturnType<typeof vi.fn> =>
  vi.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined) as ReturnType<typeof vi.fn>;

describe('Input', () => {
  it('says the unit with the label, and a press on it goes to the field', () => {
    renderUi(<Input label="Price" prefix="R$" suffix="per kg" icon="tag" />, { icons });
    const input = screen.getByRole('textbox', { name: 'Price, R$, per kg' });
    expect(icon('tag')).toBeTruthy();
    fireEvent.click(screen.getByText('R$'));
    expect(document.activeElement).toBe(input);
  });

  it('clears a field with a value and one without, and keeps the focus', () => {
    const onChangeText = vi.fn();
    function Controlled(): React.ReactElement {
      const [value, setValue] = useState('Ana');
      return <Input label="Name" clearable value={value} onChangeText={setValue} />;
    }
    renderUi(
      <>
        <Controlled />
        <Input label="City" clearable onChangeText={onChangeText} />
      </>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Clear, Name' }));
    const name = screen.getByRole('textbox', { name: 'Name' }) as HTMLInputElement;
    expect(name.value).toBe('');
    expect(document.activeElement).toBe(name);
    expect(screen.queryByRole('button')).toBeNull();
    const city = screen.getByRole('textbox', { name: 'City' }) as HTMLInputElement;
    fireEvent.change(city, { target: { value: 'Natal' } });
    fireEvent.click(screen.getByRole('button', { name: 'Clear, City' }));
    expect(city.value).toBe('');
    expect(onChangeText.mock.calls).toEqual([['Natal'], ['']]);
  });

  it('shows and hides a password, with the name of the button when no icon can be drawn', () => {
    renderUi(<Input label="Password" secureTextEntry defaultValue="1234" />);
    const input = screen.getByLabelText('Password') as HTMLInputElement;
    expect(input.type).toBe('password');
    const show = screen.getByRole('button', { name: 'Show password' });
    expect(show.textContent).toBe('Show password');
    fireEvent.click(show);
    expect(input.type).toBe('text');
    fireEvent.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(input.type).toBe('password');
  });

  it('stays blocked with disabled, whatever readOnly says, and has nothing to clear when it is read only', () => {
    renderUi(
      <>
        <Input label="Off" disabled readOnly={false} />
        <Input label="Code" readOnly clearable value="A1" loading />
      </>,
    );
    for (const name of ['Off', 'Code']) expect(screen.getByRole('textbox', { name }).hasAttribute('readonly'), name).toBe(true);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByRole('textbox', { name: 'Code' }).getAttribute('aria-busy')).toBe('true');
  });

  it('gives the native field to a ref', () => {
    const ref = createRef<TextInputRef>();
    renderUi(<Input ref={ref} label="Name" />);
    ref.current?.focus();
    expect(document.activeElement).toBe(screen.getByRole('textbox'));
  });
});

describe('Checkbox', () => {
  it('marks, unmarks and leaves mixed as marked, by press and by the space bar', () => {
    const onChange = vi.fn();
    const box = (checked: boolean | 'mixed'): React.ReactElement => (
      <Checkbox label="Gift" description="With a card" checked={checked} onChange={onChange} />
    );
    const { rerender } = renderUi(box(false));
    const control = screen.getByRole('checkbox', { name: 'Gift' });
    expect(document.getElementById(control.getAttribute('aria-describedby') ?? '')?.textContent).toBe('With a card');
    fireEvent.click(control);
    rerender(box(true));
    expect(control.getAttribute('aria-checked')).toBe('true');
    fireEvent.keyDown(control, { key: ' ' });
    fireEvent.keyDown(control, { key: 'a' });
    rerender(box('mixed'));
    expect(control.getAttribute('aria-checked')).toBe('mixed');
    fireEvent.click(control);
    expect(onChange.mock.calls).toEqual([[true], [false], [true]]);
  });

  it('shows and speaks the error, and does nothing when disabled', () => {
    const speak = spoken();
    const onChange = vi.fn();
    onPlatform('ios', () => {
      renderUi(<Checkbox label="Terms" checked={false} onChange={onChange} error="Accept the terms to go on." required />);
    });
    expect(speak).toHaveBeenCalledWith('Terms: Accept the terms to go on.');
    expect(screen.getByRole('checkbox', { name: 'Terms, required, invalid: Accept the terms to go on.' })).toBeTruthy();
    renderUi(<Checkbox label="Off" checked={false} onChange={onChange} disabled />);
    const off = screen.getByRole('checkbox', { name: 'Off' });
    fireEvent.click(off);
    fireEvent.keyDown(off, { key: ' ' });
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('Switch', () => {
  it('is one switch with its state, and follows the direction of the language', () => {
    const before = I18nManager.isRTL;
    Object.assign(I18nManager, { isRTL: true });
    const onChange = vi.fn();
    try {
      renderUi(<Switch label="Updates" description="By e-mail" value onChange={onChange} />);
    } finally {
      Object.assign(I18nManager, { isRTL: before });
    }
    const control = screen.getByRole('switch', { name: 'Updates' });
    expect(control.getAttribute('aria-checked')).toBe('true');
    expect(control.innerHTML).toContain('translateX(-20px)');
    fireEvent.click(control);
    fireEvent.keyDown(control, { key: ' ' });
    expect(onChange.mock.calls).toEqual([[false], [false]]);
  });

  it('does nothing when disabled', () => {
    const onChange = vi.fn();
    renderUi(<Switch label="Updates" value={false} onChange={onChange} disabled />);
    fireEvent.keyDown(screen.getByRole('switch'), { key: ' ' });
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('Select', () => {
  const options = [
    { value: 'am', label: 'Manhã', description: '7 to 10', icon: 'sun' },
    { value: 'pm', label: 'Afternoon' },
    { value: 'night', label: 'Night', disabled: true },
  ] as const;
  function Controlled({ onChange, ...props }: Partial<SelectProps<'am' | 'pm' | 'night'>>): React.ReactElement {
    const [value, setValue] = useState<'am' | 'pm' | 'night' | null>(null);
    return (
      <Select
        label="Time"
        options={options}
        {...props}
        value={value}
        onChange={(next) => {
          setValue(next);
          onChange?.(next);
        }}
      />
    );
  }

  it('chooses one option and closes; the same one again changes nothing', async () => {
    const onChange = vi.fn();
    renderUi(<Controlled onChange={onChange} />, { icons });
    fireEvent.click(screen.getByRole('button', { name: 'Time: Choose an option' }));
    const group = screen.getByRole('radiogroup', { name: 'Time' });
    fireEvent.click(within(group).getByRole('radio', { name: 'Night' }));
    fireEvent.keyDown(within(group).getByRole('radio', { name: 'Night' }), { key: ' ' });
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.click(within(group).getByRole('radio', { name: 'Manhã, 7 to 10' }));
    await waitFor(() => expect(screen.queryByRole('radiogroup')).toBeNull());
    fireEvent.click(screen.getByRole('button', { name: 'Time: Manhã' }));
    const chosen = screen.getByRole('radio', { name: 'Manhã, 7 to 10' });
    expect(chosen.getAttribute('aria-checked')).toBe('true');
    expect(icon('check')).toBeTruthy();
    fireEvent.keyDown(chosen, { key: ' ' });
    expect(onChange).toHaveBeenCalledExactlyOnceWith('am');
  });

  it('searches without accents, counts, and takes the focus in the search', async () => {
    renderUi(<Controlled searchLabel="Search a time" placeholder="Any time" />);
    fireEvent.click(screen.getByRole('button', { name: 'Time: Any time' }));
    const search = screen.getByRole('textbox', { name: 'Search a time' });
    await waitFor(() => expect(document.activeElement).toBe(search));
    fireEvent.change(search, { target: { value: 'manha' } });
    expect(screen.getByText('1 result')).toBeTruthy();
    fireEvent.change(search, { target: { value: 'zzz' } });
    expect(screen.getByText('Nothing found.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('radiogroup')).toBeNull());
  });

  it('shows the error and does not open when disabled', () => {
    renderUi(<Controlled error="Choose a time." disabled />);
    fireEvent.click(screen.getByRole('button'));
    expect(screen.queryByRole('radiogroup')).toBeNull();
    expect(screen.getByText('Choose a time.')).toBeTruthy();
  });
});

describe('Stepper', () => {
  function Controlled({ onChange, value: initial = 1, ...props }: Partial<StepperProps>): React.ReactElement {
    const [value, setValue] = useState(initial);
    return (
      <Stepper
        label="Quantity"
        {...props}
        value={value}
        onChange={(next) => {
          setValue(next);
          onChange?.(next);
        }}
      />
    );
  }

  it('moves by the step, inside the limits, with no rounding error', () => {
    const onChange = vi.fn();
    renderUi(<Controlled value={0.1} step={0.2} max={0.5} onChange={onChange} />);
    const more = screen.getByRole('button', { name: 'Increase, Quantity' });
    fireEvent.click(more);
    fireEvent.click(more);
    expect(more.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Decrease, Quantity' }));
    expect(onChange.mock.calls).toEqual([[0.3], [0.5], [0.3]]);
    expect(screen.getByRole('group', { name: 'Quantity' }).textContent).toContain('0.3');
  });

  it('on native, is one adjustable control that says the number', () => {
    // react-native-web drops the actions of native: they are read from the props of the element.
    const speak = spoken();
    const onChange = vi.fn();
    onPlatform('ios', () => {
      const Host = (props: StepperProps): React.ReactNode => {
        const field = Stepper(props) as React.ReactElement<{ children: (control: { a11y: object; invalid: boolean }) => React.ReactElement<Record<string, unknown>> }>;
        const control = field.props.children({ a11y: { 'aria-label': 'Quantity' }, invalid: true });
        const act = control.props['onAccessibilityAction'] as (event: object) => void;
        expect(control.props).toMatchObject({ accessible: true, accessibilityRole: 'adjustable', 'aria-valuetext': `${props.value} un` });
        act({ nativeEvent: { actionName: 'increment' } });
        act({ nativeEvent: { actionName: 'decrement' } });
        return field;
      };
      renderUi(<Host label="Quantity" value={2} max={3} min={2} onChange={onChange} format={(value) => `${value} un`} error="Too many" />);
    });
    expect(onChange.mock.calls[0]).toEqual([3]);
    expect(onChange.mock.calls.every(([value]) => value === 3)).toBe(true);
    expect(speak).toHaveBeenCalledWith('3 un');
  });

  it('does nothing when disabled', () => {
    const onChange = vi.fn();
    renderUi(<Controlled disabled onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Increase, Quantity' }));
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('ListItem', () => {
  it('is one button named with what it says, or a row with no press', () => {
    const onPress = vi.fn();
    renderUi(
      <>
        <ListItem title="Language" description="Of the app" value="English" icon="globe" onPress={onPress} />
        <ListItem title="Ana Lima" leading={<Avatar name="Ana Lima" decorative />} trailing={<Badge label="Owner" />} />
        <ListItem title="Plan" onPress={onPress} disabled accessibilityLabel="Plan, not available" />
      </>,
      { icons },
    );
    fireEvent.click(screen.getByRole('button', { name: 'Language, Of the app, English' }));
    fireEvent.click(screen.getByRole('button', { name: 'Plan, not available' }));
    expect(onPress).toHaveBeenCalledOnce();
    expect(icon('globe')).toBeTruthy();
    expect(icon('chevron-right')).toBeTruthy();
    expect(screen.getAllByRole('button')).toHaveLength(2);
    expect(screen.getByText('Owner')).toBeTruthy();
  });
});

describe('Avatar', () => {
  it('takes the first and the last name, and letters of any alphabet', () => {
    expect(['Ana Lima', 'ana maria de lima', 'Tupik', '  ', '𝒜na Lima', 'élida'].map(initialsOf)).toEqual(['AL', 'AL', 'T', '', '𝒜L', 'É']);
  });

  it('shows the initials when the picture fails, and tries another picture', () => {
    class Broken {
      onerror: ((event: string) => void) | null = null;
      onload: (() => void) | null = null;
      set src(value: string) {
        setTimeout(() => (value.includes('broken') ? this.onerror?.('404') : this.onload?.()), 0);
      }
    }
    vi.stubGlobal('Image', Broken);
    const avatar = (uri: string): React.ReactElement => <Avatar name="Ana Lima" size="lg" source={{ uri }} />;
    const { rerender } = renderUi(avatar('https://example.com/broken.png'));
    const picture = screen.getByRole('img', { name: 'Ana Lima' });
    expect(picture.textContent).toBe('');
    return waitFor(() => expect(picture.textContent).toBe('AL')).then(() => {
      rerender(avatar('https://example.com/ana.png'));
      expect(picture.textContent).toBe('');
      vi.unstubAllGlobals();
    });
  });

  it('is left out of the reading when the name is next to it', () => {
    renderUi(<Avatar name="Ana Lima" size="sm" decorative />);
    expect(screen.queryByRole('img')).toBeNull();
  });
});

describe('ProgressBar', () => {
  it.each([
    [30, 60, '50%', 50],
    [90, 60, '100%', 100],
    [-1, 60, '0%', 0],
    [1, 0, '0%', 0],
    [Number.NaN, 60, '0%', 0],
  ])('%d of %d is %s', (value, max, text, now) => {
    renderUi(<ProgressBar label="Sending" value={value} max={max} />);
    const bar = screen.getByRole('progressbar', { name: 'Sending' });
    expect(bar.getAttribute('aria-valuenow')).toBe(String(now));
    expect(within(bar).getByText(text)).toBeTruthy();
  });

  it('takes a text of its own, and hides both', () => {
    renderUi(<ProgressBar label="Steps" value={2} max={3} valueText="Step 2 of 3" hideLabel />);
    expect(screen.getByRole('progressbar').getAttribute('aria-valuetext')).toBe('Step 2 of 3');
    expect(screen.queryByText('Steps')).toBeNull();
  });
});

describe('EmptyState, Divider and Screen', () => {
  it('says what is missing and offers the way out', () => {
    const onPress = vi.fn();
    renderUi(<EmptyState icon="package" title="No orders" description="They show up here." action={{ label: 'Order', onPress, icon: 'plus' }} />, { icons });
    expect(screen.getByRole('heading', { name: 'No orders' })).toBeTruthy();
    expect(icon('package')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Order' }));
    expect(onPress).toHaveBeenCalledOnce();
  });

  it('announces a load that failed', () => {
    const speak = spoken();
    onPlatform('ios', () => {
      renderUi(<EmptyState tone="danger" title="No connection" action={{ label: 'Try again', onPress: () => undefined }} />);
      renderUi(<EmptyState tone="danger" title="Failed" description="Try later." />);
    });
    expect(speak.mock.calls).toEqual([['No connection'], ['Failed. Try later.']]);
    expect(screen.getAllByRole('alert')).toHaveLength(2);
  });

  it('reads the text of a divider, not the line', () => {
    const { container } = renderUi(
      <>
        <Divider />
        <Divider label="or" />
      </>,
    );
    expect(container.textContent).toBe('or');
    expect(container.firstElementChild?.getAttribute('aria-hidden')).toBe('true');
  });

  it('keeps the content of a screen out of the system bars', () => {
    const { container } = renderUi(
      <Screen safeTop scroll={false}>
        <Text>List</Text>
      </Screen>,
      { insets: { top: 47, bottom: 34, left: 10 } },
    );
    expect(getComputedStyle(container.firstElementChild as Element).paddingTop).toBe('47px');
    expect(getComputedStyle(screen.getByText('List').parentElement as Element).paddingLeft).toBe('26px');
  });

  it('takes the pull to refresh on native', () => {
    onPlatform('ios', () =>
      renderUi(
        <Screen onRefresh={() => undefined} refreshing>
          <Text>List</Text>
        </Screen>,
      ),
    );
    expect(screen.getByText('List')).toBeTruthy();
  });
});

describe('Tabs', () => {
  it('chooses with the space bar, and draws the icons', () => {
    const onChange = vi.fn();
    const items = [
      { value: 'a', label: 'All', icon: 'list' },
      { value: 'b', label: 'Late', icon: 'clock' },
      { value: 'c', label: 'Off', disabled: true },
    ] as const;
    renderUi(<Tabs label="Orders" items={items} value="a" onChange={onChange} />, { icons });
    for (const name of ['All', 'Off', 'Late']) fireEvent.keyDown(screen.getByRole('tab', { name }), { key: ' ' });
    expect(onChange).toHaveBeenCalledExactlyOnceWith('b');
    expect(icon('clock')).toBeTruthy();
  });
});

describe('DateField', () => {
  const open = (props: Partial<Parameters<typeof DateField>[0]> = {}): Mock<(value: string | null) => void> => {
    const onChange = vi.fn<(value: string | null) => void>();
    renderUi(<DateField label="Day" value="2026-12-22" onChange={onChange} {...props} />, { icons });
    expect(icon('calendar')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^Day/ }));
    return onChange;
  };

  it('jumps to a month of another year, inside the limits', () => {
    const onChange = open({ min: '2025-03-10' });
    fireEvent.click(screen.getByRole('button', { name: 'December 2026, Choose the month' }));
    fireEvent.click(screen.getByRole('button', { name: 'Next year' }));
    fireEvent.click(screen.getByRole('button', { name: 'Previous year' }));
    fireEvent.click(screen.getByRole('button', { name: 'Previous year' }));
    expect(screen.getByRole('button', { name: 'Previous year' }).getAttribute('aria-disabled')).toBe('true');
    expect(screen.getByRole('button', { name: 'February 2025' }).getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'March 2025' }));
    fireEvent.click(screen.getByRole('button', { name: 'Wednesday, March 12, 2025' }));
    expect(onChange).toHaveBeenCalledExactlyOnceWith('2025-03-12');
  });

  it('offers today only when it can be chosen', () => {
    vi.useFakeTimers({ now: new Date('2026-12-22T12:00:00Z'), toFake: ['Date'] });
    const onChange = open({ value: null });
    fireEvent.click(screen.getByRole('button', { name: 'Today' }));
    expect(onChange).toHaveBeenCalledExactlyOnceWith('2026-12-22');
    // 2026-12-22 is a Tuesday.
    renderUi(<DateField label="Other" value={null} onChange={onChange} disabledDays={[2]} />);
    fireEvent.click(screen.getByRole('button', { name: /^Other/ }));
    expect(screen.queryByRole('button', { name: 'Today' })).toBeNull();
  });
});

describe('CommandPalette with a keyboard', () => {
  const items = [
    { value: 'orders', label: 'Orders', icon: 'package' },
    { value: 'export', label: 'Export', disabled: true },
    { value: 'people', label: 'People' },
  ] as const;
  const setup = (props: { loadingText?: string } = {}): { onSelect: ReturnType<typeof vi.fn>; input: HTMLElement; press: (key: string) => void } => {
    const onSelect = vi.fn();
    renderUi(<CommandPalette open title="Go to" searchLabel="Search" items={items} onSelect={onSelect} onClose={() => undefined} {...props} />, { icons });
    const input = screen.getByRole('textbox');
    return { onSelect, input, press: (key) => fireEvent.keyDown(input, { key }) };
  };

  it('takes the focus in the search, and walks over the items that can be chosen', async () => {
    const { onSelect, input, press } = setup();
    await waitFor(() => expect(document.activeElement).toBe(input));
    expect(icon('package')).toBeTruthy();
    press('Enter');
    expect(onSelect).not.toHaveBeenCalled();
    press('ArrowUp');
    expect(input.getAttribute('aria-activedescendant')).toBeNull();
    press('ArrowDown');
    press('ArrowDown');
    press('ArrowDown');
    expect(document.getElementById(input.getAttribute('aria-activedescendant') ?? '')?.getAttribute('aria-label')).toBe('People');
    press('Enter');
    expect(onSelect).toHaveBeenCalledExactlyOnceWith('people');
  });

  it('runs the first result with Enter', () => {
    const { onSelect, input, press } = setup();
    fireEvent.change(input, { target: { value: 'pe' } });
    press('Enter');
    expect(onSelect).toHaveBeenCalledExactlyOnceWith('people');
  });

  it('waits for the items with a text', () => {
    const { onSelect, input, press } = setup({ loadingText: 'Loading pages…' });
    expect(screen.getByRole('status').textContent).toBe('Loading pages…');
    fireEvent.change(input, { target: { value: 'pe' } });
    press('Enter');
    expect(onSelect).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'People' })).toBeNull();
  });
});

it('Button takes a drawing of the app on each side', () => {
  renderUi(<Button label="Open" icon={() => <i data-icon="own" />} iconRight="chevron-down" loading />);
  expect(icon('own')).toBeTruthy();
});

