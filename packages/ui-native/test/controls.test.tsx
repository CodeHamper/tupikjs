import { fireEvent, render, screen, within } from '@testing-library/react';
import { AccessibilityInfo, View } from 'react-native';
import { describe, expect, it, vi } from 'vitest';
import { Alert, Badge, Button, Card, Field, Input, Loading, Skeleton, Tabs, Text, ThemeProvider } from '../src/index.js';
import { announce, moveFocus } from '../src/a11y.js';
import { colors } from '../src/tokens.js';
import { onPlatform, renderUi } from './helpers.js';

const rgb = (hex: string): string =>
  `rgb(${[1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16)).join(', ')})`;
const styleOf = (element: Element | null): CSSStyleDeclaration => {
  if (element === null) throw new Error('no element');
  return getComputedStyle(element);
};

describe('Text', () => {
  it('gives headings their level and leaves the rest as text', () => {
    renderUi(
      <>
        <Text variant="display">Orders</Text>
        <Text variant="title">Open</Text>
        <Text variant="heading">Bakery</Text>
        <Text>Body</Text>
      </>,
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Orders' })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 2, name: 'Open' })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 3, name: 'Bakery' })).toBeTruthy();
    expect(screen.getAllByRole('heading')).toHaveLength(3);
  });

  it('takes tone, weight, the fonts of the theme and a style of the caller', () => {
    renderUi(
      <>
        <Text tone="danger" weight="bold">Late</Text>
        <Text variant="code">id_1</Text>
        <Text style={{ textAlign: 'right' }}>42</Text>
      </>,
      { fonts: { sans: 'Archivo', mono: 'Plex' } },
    );
    expect(styleOf(screen.getByText('Late')).color).toBe(rgb(colors.light.dangerFg));
    expect(styleOf(screen.getByText('Late')).fontWeight).toBe('700');
    expect(styleOf(screen.getByText('Late')).fontFamily).toContain('Archivo');
    expect(styleOf(screen.getByText('id_1')).fontFamily).toContain('Plex');
    expect(styleOf(screen.getByText('42')).textAlign).toMatch(/right|end/);
  });
});

describe('Button', () => {
  it('is a named button and calls onPress', () => {
    const onPress = vi.fn();
    renderUi(<Button label="Save" onPress={onPress} testID="save" accessibilityHint="Sends the order" />);
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onPress).toHaveBeenCalledOnce();
    expect(screen.getByTestId('save')).toBeTruthy();
  });

  it.each(['outline', 'primary', 'secondary', 'ghost', 'danger'] as const)('%s changes fill while pressed', (variant) => {
    renderUi(<Button label="Go" variant={variant} />);
    const button = screen.getByRole('button');
    const box = button.firstElementChild;
    const rest = styleOf(box).backgroundColor;
    fireEvent.mouseDown(button);
    // The press is delayed so a scroll does not light the button up.
    return vi.waitFor(() => expect(styleOf(button.firstElementChild).backgroundColor).not.toBe(rest));
  });

  it.each(['sm', 'md', 'lg'] as const)('size %s keeps a target of at least 44 dp', (size) => {
    renderUi(<Button label="Go" size={size} />);
    const target = styleOf(screen.getByRole('button'));
    expect(Number.parseInt(target.minHeight, 10)).toBeGreaterThanOrEqual(44);
    expect(Number.parseInt(target.minWidth, 10)).toBeGreaterThanOrEqual(44);
  });

  it('does not press while disabled or loading, and says so', () => {
    const onPress = vi.fn();
    renderUi(
      <>
        <Button label="Off" disabled onPress={onPress} />
        <Button label="Busy" loading onPress={onPress} icon={() => <View testID="icon" />} />
      </>,
    );
    const off = screen.getByRole('button', { name: 'Off' });
    const busy = screen.getByRole('button', { name: 'Busy' });
    fireEvent.click(off);
    fireEvent.click(busy);
    expect(onPress).not.toHaveBeenCalled();
    expect(off.getAttribute('aria-disabled')).toBe('true');
    expect(off.getAttribute('aria-busy')).not.toBe('true');
    expect(busy.getAttribute('aria-busy')).toBe('true');
    expect(busy.getAttribute('aria-disabled')).toBe('true');
  });

  it('keeps the name of an icon button and gives the icon its colour', () => {
    const icon = vi.fn(() => <View testID="icon" />);
    renderUi(<Button label="Search" variant="primary" size="lg" iconOnly icon={icon} />);
    const button = screen.getByRole('button', { name: 'Search' });
    expect(within(button).queryByText('Search')).toBeNull();
    expect(icon).toHaveBeenCalledWith({ color: colors.light.onPrimary, size: 20 });
    expect(screen.getByTestId('icon').closest('[aria-hidden="true"]')).toBeTruthy();
  });
});

describe('Input and Field', () => {
  it('names the field and connects the hint', () => {
    renderUi(<Input label="E-mail" hint="We only write about orders" defaultValue="ana@example.com" />);
    const input = screen.getByRole('textbox', { name: 'E-mail' });
    expect((input as HTMLInputElement).value).toBe('ana@example.com');
    const hint = document.getElementById(input.getAttribute('aria-describedby') ?? '');
    expect(hint?.textContent).toBe('We only write about orders');
    expect(input.getAttribute('aria-invalid')).toBeNull();
  });

  it('marks the error, describes it and paints the border', () => {
    renderUi(<Input label="E-mail" error="Type an address with @" hint="Work address" required />);
    const input = screen.getByRole('textbox', { name: 'E-mail' });
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(input.getAttribute('aria-required')).toBe('true');
    const described = (input.getAttribute('aria-describedby') ?? '').split(' ').map((id) => document.getElementById(id)?.textContent);
    expect(described).toEqual(['Type an address with @', 'Work address']);
    expect(screen.getByText('Type an address with @').closest('[aria-live="polite"]')).toBeTruthy();
    expect(screen.getByText('(required)', { exact: false })).toBeTruthy();
    expect(styleOf(input.parentElement).borderTopColor).toBe(rgb(colors.light.danger));
  });

  it('reports typing, focus and blur', () => {
    const calls = { text: vi.fn(), focus: vi.fn(), blur: vi.fn() };
    renderUi(<Input label="Name" onChangeText={calls.text} onFocus={calls.focus} onBlur={calls.blur} />);
    const input = screen.getByRole('textbox');
    fireEvent.focus(input);
    expect(styleOf(input.parentElement).borderTopColor).toBe(rgb(colors.light.ring));
    fireEvent.change(input, { target: { value: 'Ana' } });
    fireEvent.blur(input);
    expect(styleOf(input.parentElement).borderTopColor).toBe(rgb(colors.light.borderStrong));
    expect(calls.text).toHaveBeenCalledWith('Ana');
    expect(calls.focus).toHaveBeenCalledOnce();
    expect(calls.blur).toHaveBeenCalledOnce();
  });

  it('blocks editing when disabled, and keeps the name when the label is hidden', () => {
    renderUi(<Input label="Search" hideLabel disabled multiline />);
    const input = screen.getByRole('textbox', { name: 'Search' });
    expect(input.hasAttribute('readonly') || input.hasAttribute('disabled')).toBe(true);
    expect(screen.queryByText('Search')).toBeNull();
  });

  it('on native, puts the state in the name and the hint in the accessibility hint', () => {
    const control = vi.fn((_: { a11y: object; invalid: boolean }) => null);
    onPlatform('ios', () =>
      renderUi(
        <Field label="E-mail" error="Type an address with @" hint="Work address" required>
          {control}
        </Field>,
      ),
    );
    expect(control).toHaveBeenCalledWith({
      a11y: { 'aria-label': 'E-mail, required, invalid: Type an address with @', accessibilityHint: 'Work address' },
      invalid: true,
    });
    onPlatform('android', () => renderUi(<Field label="Name">{control}</Field>));
    expect(control).toHaveBeenLastCalledWith({ a11y: { 'aria-label': 'Name' }, invalid: false });
  });

  it('speaks the error on iOS when it appears', () => {
    const speak = vi.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
    onPlatform('ios', () => renderUi(<Input label="E-mail" error="Type an address with @" />));
    expect(speak).toHaveBeenCalledWith('E-mail: Type an address with @');
  });
});

describe('Card', () => {
  it('groups a heading, a description, content and actions', () => {
    renderUi(
      <Card
        title="Basic"
        description="Up to 3 people"
        trailing={<Badge label="New" tone="brand" dot />}
        footer={<Button label="Choose" />}
        testID="card"
      >
        <Text>R$ 49</Text>
      </Card>,
    );
    expect(screen.getByRole('heading', { name: 'Basic' })).toBeTruthy();
    expect(within(screen.getByTestId('card')).getByRole('button', { name: 'Choose' })).toBeTruthy();
    expect(screen.getByText('New')).toBeTruthy();
  });

  it('is one named button with onPress', () => {
    const onPress = vi.fn();
    renderUi(<Card title="Order 12" accessibilityLabel="Open order 12" onPress={onPress} testID="order" variant="elevated" />);
    fireEvent.click(screen.getByRole('button', { name: 'Open order 12' }));
    expect(onPress).toHaveBeenCalledOnce();
  });

  it('draws no header without title, description or trailing', () => {
    renderUi(
      <Card variant="muted">
        <Text>Only content</Text>
      </Card>,
    );
    expect(screen.queryByRole('heading')).toBeNull();
  });
});

describe('Badge', () => {
  it.each([
    ['neutral', colors.light.fgMuted],
    ['brand', colors.light.primarySoftFg],
    ['success', colors.light.successFg],
  ] as const)('%s writes its text in the colour of the tone', (tone, color) => {
    renderUi(<Badge label="Paid" tone={tone} />);
    expect(styleOf(screen.getByText('Paid')).color).toBe(rgb(color));
  });
});

describe('Alert', () => {
  it('is part of the screen by default, with action and close', () => {
    const action = vi.fn();
    const dismiss = vi.fn();
    renderUi(
      <Alert title="Offline" tone="warning" action={{ label: 'Try again', onPress: action }} onDismiss={dismiss}>
        The list may be old.
      </Alert>,
    );
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByText('The list may be old.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(action).toHaveBeenCalledOnce();
    expect(dismiss).toHaveBeenCalledOnce();
  });

  it('has the alert role when assertive, and is spoken on iOS', () => {
    const speak = vi.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
    renderUi(<Alert title="Payment refused" tone="danger" live="assertive" />);
    expect(screen.getByRole('alert').textContent).toContain('Payment refused');
    expect(speak).not.toHaveBeenCalled();
    onPlatform('ios', () => {
      renderUi(<Alert title="Saved" live="polite" />);
      renderUi(
        <Alert title="Refused" live="polite">
          Use another card.
        </Alert>,
      );
    });
    expect(speak.mock.calls).toEqual([['Saved'], ['Refused. Use another card.']]);
  });
});

describe('Loading and Skeleton', () => {
  it('writes and announces what is loading', () => {
    renderUi(
      <>
        <Loading label="Loading orders…" />
        <Loading label="Saving…" inline />
      </>,
    );
    const [region] = screen.getAllByRole('status');
    expect(region?.textContent).toBe('Loading orders…');
    expect(region?.getAttribute('aria-busy')).toBe('true');
    expect(region?.getAttribute('aria-live')).toBe('polite');
  });

  it('draws hidden lines, the last one shorter', () => {
    const { container } = renderUi(<Skeleton lines={3} height={12} radius="md" />);
    const group = container.querySelector('[aria-hidden="true"]');
    expect(group?.children).toHaveLength(3);
    expect(styleOf(group?.children[2] ?? null).width).toBe('60%');
    expect(styleOf(group?.children[0] ?? null).width).toBe('100%');
  });

  it('does not pulse with reduced motion', async () => {
    vi.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    const { container } = render(
      <ThemeProvider scheme="light">
        <Skeleton width={80} />
      </ThemeProvider>,
    );
    const group = container.querySelector('[aria-hidden="true"]');
    await vi.waitFor(() => expect(styleOf(group).opacity).toBe('1'));
    await new Promise((resolve) => setTimeout(resolve, 80));
    expect(styleOf(group).opacity).toBe('1');
  });
});

describe('Tabs', () => {
  const items = [
    { value: 'open', label: 'Open' },
    { value: 'paid', label: 'Paid' },
    { value: 'archived', label: 'Archived', disabled: true },
  ] as const;

  it.each(['underline', 'segmented'] as const)('%s: names the group, marks the selected tab and its panel', (variant) => {
    const onChange = vi.fn();
    renderUi(
      <Tabs label="Orders" items={items} value="open" onChange={onChange} variant={variant}>
        <Text>3 open orders</Text>
      </Tabs>,
    );
    const list = screen.getByRole('tablist', { name: 'Orders' });
    expect(within(list).getAllByRole('tab')).toHaveLength(3);
    expect(screen.getByRole('tab', { name: 'Open', selected: true })).toBeTruthy();
    expect(screen.getByRole('tabpanel', { name: 'Open' }).textContent).toBe('3 open orders');
    fireEvent.click(screen.getByRole('tab', { name: 'Open' }));
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('tab', { name: 'Archived' }));
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('tab', { name: 'Paid' }));
    expect(onChange).toHaveBeenCalledExactlyOnceWith('paid');
  });

  it('draws no panel without content', () => {
    renderUi(<Tabs label="Orders" items={items} value="open" onChange={() => undefined} />);
    expect(screen.queryByRole('tabpanel')).toBeNull();
  });
});

describe('focus and announcements', () => {
  it('moves the screen reader on native and the keyboard on the web', () => {
    const focus = vi.fn();
    const target = { focus } as unknown as Parameters<typeof moveFocus>[0]['current']; // only focus() is used
    // react-native-web does not have this method.
    const send = vi.fn();
    Object.assign(AccessibilityInfo, { sendAccessibilityEvent: send });
    moveFocus({ current: null });
    moveFocus({ current: target });
    expect(focus).toHaveBeenCalledOnce();
    onPlatform('android', () => moveFocus({ current: target }));
    expect(send).toHaveBeenCalledExactlyOnceWith(target, 'focus');
  });

  it('leaves the announcement to the live region outside iOS', () => {
    const speak = vi.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
    announce('web');
    onPlatform('android', () => announce('android'));
    expect(speak).not.toHaveBeenCalled();
  });
});
