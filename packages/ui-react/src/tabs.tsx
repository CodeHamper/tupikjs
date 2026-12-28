import { useId, type ComponentPropsWithoutRef, type KeyboardEvent, type ReactElement, type ReactNode } from 'react';
import { hasModifier, useControlled } from './internal.js';

export interface TabItem {
  /** Identifies the tab in `value` and `onValueChange`. */
  readonly value: string;
  readonly label: ReactNode;
  /** The panel of the tab. When no tab has one, only the list is rendered and the content is yours. */
  readonly content?: ReactNode;
  readonly disabled?: boolean | undefined;
}

export interface TabsProps extends Omit<ComponentPropsWithoutRef<'div'>, 'children' | 'defaultValue' | 'onChange'> {
  readonly items: readonly TabItem[];
  /** The selected tab, when the application keeps it. */
  readonly value?: string | undefined;
  /** The first selected tab, when the component keeps it. Default: the first one that is not disabled. */
  readonly defaultValue?: string | undefined;
  readonly onValueChange?: ((value: string) => void) | undefined;
  /** `automatic` (the default) selects with the arrows. `manual` only moves the focus, and Enter or Space selects: for panels that are slow to load. */
  readonly activation?: 'automatic' | 'manual' | undefined;
  readonly orientation?: 'horizontal' | 'vertical' | undefined;
  /** The segmented look, `.tabs-pills`. */
  readonly pills?: boolean | undefined;
  /** Keeps the content of the other tabs mounted, with its state. By default only the selected one is mounted. */
  readonly keepMounted?: boolean | undefined;
}

/**
 * Tabs whose state belongs to the component tree. `data-controlled` tells `@tupik/ui/js` to leave this list alone, so nothing
 * else writes on the elements. Give the list a name with `aria-label` or `aria-labelledby`.
 */
export function Tabs({
  items,
  value,
  defaultValue,
  onValueChange,
  activation = 'automatic',
  orientation = 'horizontal',
  pills = false,
  keepMounted = false,
  'aria-label': label,
  'aria-labelledby': labelledBy,
  ...rest
}: TabsProps): ReactElement {
  const id = useId();
  const [current, setCurrent] = useControlled(value, defaultValue);
  const firstEnabled = items.findIndex((item) => !item.disabled);
  const found = items.findIndex((item) => item.value === current);
  // Without a `value` some tab is always open, also after the open one leaves the list.
  const selected = found < 0 && value === undefined ? firstEnabled : found;
  // One stop for the whole list. A disabled tab takes no focus, so Tab enters by the first one that does.
  const stop = selected < 0 || items[selected]?.disabled ? firstEnabled : selected;
  const panels = items.some((item) => item.content !== undefined);

  const select = (item: TabItem): void => {
    if (item.value === items[selected]?.value) return;
    setCurrent(item.value);
    onValueChange?.(item.value);
  };

  const move = (event: KeyboardEvent<HTMLDivElement>): void => {
    // Alt and an arrow go back a page.
    if (hasModifier(event) || event.shiftKey) return;
    const tabs = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
    const enabled = tabs.filter((tab) => !tab.disabled);
    const at = enabled.findIndex((tab) => tab === event.target);
    const rtl = getComputedStyle(event.currentTarget).direction === 'rtl';
    const [next, previous] = orientation === 'vertical' ? ['ArrowDown', 'ArrowUp'] : rtl ? ['ArrowLeft', 'ArrowRight'] : ['ArrowRight', 'ArrowLeft'];
    const target =
      event.key === next ? enabled[(at + 1) % enabled.length]
      : event.key === previous ? enabled.at(at - 1)
      : event.key === 'Home' ? enabled[0]
      : event.key === 'End' ? enabled.at(-1)
      : undefined;
    if (!target) return;
    event.preventDefault();
    target.focus();
    const item = items[tabs.indexOf(target)];
    if (item && activation === 'automatic') select(item);
  };

  return (
    <div {...rest}>
      <div
        className={pills ? 'tabs-pills' : 'tabs'}
        role="tablist"
        data-controlled=""
        aria-label={label}
        aria-labelledby={labelledBy}
        aria-orientation={orientation === 'vertical' ? 'vertical' : undefined}
        onKeyDown={move}
      >
        {items.map((item, index) => (
          <button
            key={item.value}
            className="tab"
            type="button"
            role="tab"
            id={`${id}tab${index}`}
            aria-selected={index === selected}
            aria-controls={panels ? `${id}panel${index}` : undefined}
            tabIndex={index === stop ? 0 : -1}
            disabled={item.disabled}
            onClick={() => select(item)}
          >
            {item.label}
          </button>
        ))}
      </div>
      {panels &&
        items.map((item, index) => (
          <div key={item.value} role="tabpanel" id={`${id}panel${index}`} aria-labelledby={`${id}tab${index}`} tabIndex={0} hidden={index !== selected}>
            {(keepMounted || index === selected) && item.content}
          </div>
        ))}
    </div>
  );
}
