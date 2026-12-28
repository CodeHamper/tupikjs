import { useEffect, useId, useRef, useState, type ComponentPropsWithoutRef, type FocusEvent, type KeyboardEvent, type MouseEvent as ReactMouseEvent, type ReactElement, type ReactNode } from 'react';
import { classes, fold, hasModifier, useBrowserLayoutEffect } from './internal.js';

export interface MenuAction {
  readonly type?: 'action' | undefined;
  readonly label: ReactNode;
  /** An `<svg>` with `aria-hidden`, before the label. */
  readonly icon?: ReactNode;
  /** Makes the item a link. `onSelect` runs before the browser follows it, and `event.preventDefault()` there keeps the page. */
  readonly href?: string | undefined;
  /** The person chose the item. The menu is closed and the focus is on the button by then, so a dialog opened here gives it back there. */
  readonly onSelect?: ((event: ReactMouseEvent<HTMLElement>) => void) | undefined;
  readonly disabled?: boolean | undefined;
  /** A destructive action, in red. Say what it does in the label too. */
  readonly danger?: boolean | undefined;
}

/** An action, a line between groups, or the name of a group. */
export type MenuItem = MenuAction | { readonly type: 'separator' } | { readonly type: 'label'; readonly label: ReactNode };

export interface MenuProps extends Omit<ComponentPropsWithoutRef<'div'>, 'children' | 'onSelect'> {
  /** What the button shows. Only an icon needs an `aria-label` too, which goes to the button. */
  readonly label: ReactNode;
  readonly items: readonly MenuItem[];
  /** Classes of the button. Default: `btn`. */
  readonly buttonClassName?: string | undefined;
  readonly disabled?: boolean | undefined;
  /** The side of the button the menu lines up with. */
  readonly align?: 'start' | 'end' | undefined;
  /** Opens upwards, for a button at the bottom of the screen. */
  readonly up?: boolean | undefined;
}

const isAction = (item: MenuItem): item is MenuAction => item.type === undefined || item.type === 'action';

/**
 * A button that opens a list of actions, with the state in the component tree: `@tupik/ui/js` has no part in it. The focus goes
 * into the menu, the arrows, Home, End and the first letter move it, and Esc gives it back to the button.
 */
export function Menu({ label, items, buttonClassName = 'btn', disabled, align = 'start', up = false, className, 'aria-label': name, onKeyDown, onBlur, ...rest }: MenuProps): ReactElement {
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  /** Where the focus goes when the menu shows: the first item, or the last (`-1`). */
  const entry = useRef(0);

  const choices = (): HTMLElement[] => [...(box.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"])') ?? [])];
  const show = (index: 0 | -1): void => {
    entry.current = index;
    if (open) choices().at(index)?.focus();
    setOpen(true);
  };
  const close = (): void => {
    setOpen(false);
    button.current?.focus();
  };

  useBrowserLayoutEffect(() => {
    if (open) choices().at(entry.current)?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const outside = (event: Event): void => {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);

  const left = (event: FocusEvent<HTMLDivElement>): void => {
    onBlur?.(event);
    // Without a next element the window lost the focus, or a browser that does not focus buttons is in the middle of a click.
    if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
  };

  const pressed = (event: KeyboardEvent<HTMLDivElement>): void => {
    onKeyDown?.(event);
    if (event.defaultPrevented || hasModifier(event)) return;
    if (event.key === 'Escape') {
      if (!open) return;
      // A dialog around the menu stays open.
      event.preventDefault();
      return close();
    }
    // Out of the menu backwards is the button, which is inside this element: the focus alone would not close it.
    if (event.key === 'Tab' && event.shiftKey && open && event.target !== button.current) {
      event.preventDefault();
      return close();
    }
    const item = (event.target as Element).closest<HTMLElement>('[role="menuitem"]');
    if (!item) {
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      event.preventDefault();
      if (!disabled) show(event.key === 'ArrowDown' ? 0 : -1);
      return;
    }
    // A button answers to Space by itself; a link does not.
    if (event.key === ' ' && item.tagName === 'A') {
      event.preventDefault();
      return item.click();
    }
    const all = choices();
    const at = all.indexOf(item);
    const others = [...all.slice(at + 1), ...all.slice(0, at + 1)];
    const target =
      event.key === 'ArrowDown' ? all[(at + 1) % all.length]
      : event.key === 'ArrowUp' ? all.at(at - 1)
      : event.key === 'Home' ? all[0]
      : event.key === 'End' ? all.at(-1)
      : event.key.length === 1 && event.key !== ' ' ? others.find((other) => fold(other.textContent ?? '').trim().startsWith(fold(event.key)))
      : undefined;
    if (!target) return;
    event.preventDefault();
    target.focus();
  };

  const choose = (event: ReactMouseEvent<HTMLElement>, item: MenuAction): void => {
    // The menu is still on the screen while it fades out: the second click of a double click is not another choice.
    if (item.disabled || !open) return event.preventDefault();
    close();
    item.onSelect?.(event);
  };

  return (
    <div
      {...rest}
      ref={box}
      className={classes('dropdown', align === 'end' && 'dropdown-end', up && 'dropdown-up', className)}
      data-state={open ? 'open' : 'closed'}
      onKeyDown={pressed}
      onBlur={left}
    >
      <button
        ref={button}
        className={buttonClassName}
        type="button"
        id={`${id}button`}
        aria-label={name}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={`${id}menu`}
        disabled={disabled}
        onClick={() => (open ? close() : show(0))}
      >
        {label}
      </button>
      {/* It can take the focus, so a click on the name of a group does not send it to the page. */}
      <div className="dropdown-menu" role="menu" id={`${id}menu`} aria-labelledby={`${id}button`} tabIndex={-1} hidden={!open}>
        {items.map((item, index) => {
          if (!isAction(item)) {
            return item.type === 'separator' ? <div key={index} className="menu-divider" role="separator" /> : <p key={index} className="menu-label" role="presentation">{item.label}</p>;
          }
          const shared = {
            className: classes('menu-item', item.danger && 'menu-item-danger'),
            role: 'menuitem',
            tabIndex: -1,
            'aria-disabled': item.disabled ? true : undefined,
            onClick: (event: ReactMouseEvent<HTMLElement>) => choose(event, item),
          };
          return item.href === undefined ? (
            <button key={index} {...shared} type="button">{item.icon}{item.label}</button>
          ) : (
            <a key={index} {...shared} href={item.href}>{item.icon}{item.label}</a>
          );
        })}
      </div>
    </div>
  );
}
