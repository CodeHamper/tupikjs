import { forwardRef, useEffect, useId, useReducer, useRef, useState, type ChangeEvent, type ComponentPropsWithoutRef, type FocusEvent, type KeyboardEvent } from 'react';
import { classes, fold, hasModifier, useBrowserLayoutEffect, useControlled, useLatest, useSharedRef } from './internal.js';

export interface ComboboxOption {
  readonly value: string;
  /** What the list and the field show. */
  readonly label: string;
  /** Extra words that find the option. */
  readonly keywords?: string | undefined;
  readonly disabled?: boolean | undefined;
}

export interface ComboboxLabels {
  /** Name of the list. Default: `Options`. */
  readonly list?: string | undefined;
  /** Shown and announced when nothing matches. Default: `No results`. */
  readonly empty?: string | undefined;
  /** Shown and announced with `busy`. Default: `Loading…`. */
  readonly busy?: string | undefined;
}

export interface ComboboxProps extends Omit<ComponentPropsWithoutRef<'input'>, 'value' | 'defaultValue' | 'type' | 'role'> {
  readonly options: readonly ComboboxOption[];
  /** The `value` of the chosen option, or `null`, when the application keeps it. */
  readonly value?: string | null | undefined;
  readonly defaultValue?: string | null | undefined;
  /** The person chose an option, or emptied the field (`null`). */
  readonly onValueChange?: ((value: string | null, option: ComboboxOption | null) => void) | undefined;
  /** The text the person is typing. With `remote`, look the options up with it. */
  readonly onSearch?: ((text: string) => void) | undefined;
  /** `options` is already the answer to the search: the component does not filter it. */
  readonly remote?: boolean | undefined;
  /** The options are on their way. */
  readonly busy?: boolean | undefined;
  /** The form sends the `value` of the option under this name, in a hidden field. */
  readonly name?: string | undefined;
  readonly labels?: ComboboxLabels | undefined;
}

/**
 * A field that finds one option of a list, with the state in the component tree: `@tupik/ui/js` has no part in it. The focus
 * stays in the field. What is typed only filters: leaving without choosing puts the last choice back.
 */
export const Combobox = forwardRef<HTMLInputElement, ComboboxProps>(function Combobox(
  { options, value, defaultValue = null, onValueChange, onSearch, remote = false, busy = false, name, labels = {}, className, disabled, readOnly, onChange, onKeyDown, onClick, onBlur, ...rest },
  ref,
) {
  const id = useId();
  const [input, attach] = useSharedRef(ref);
  const list = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useControlled(value, defaultValue);
  const [open, setOpen] = useState(false);
  /** The text of a search in progress; `null` shows the choice. */
  const [search, setSearch] = useState<string | null>(null);
  /** The option of the keyboard, by value: a new list from the server does not move it to another one. */
  const [active, setActive] = useState<string | null>(null);
  /** The options chosen so far, kept for when a remote search takes them out of `options`. */
  const known = useRef(new Map<string | null, ComboboxOption>());
  const chosen = options.find((option) => option.value === current) ?? known.current.get(current) ?? null;
  useBrowserLayoutEffect(() => {
    if (chosen) known.current.set(chosen.value, chosen);
  });

  const words = remote || search === null ? [] : fold(search).split(/\s+/).filter(Boolean);
  const shown = options.filter((option) => {
    const text = fold(`${option.label} ${option.keywords ?? ''}`);
    return words.every((word) => text.includes(word));
  });
  const reachable = shown.filter((option) => !option.disabled);
  const at = reachable.findIndex((option) => option.value === active);
  const message = busy ? (labels.busy ?? 'Loading…') : shown.length === 0 ? (labels.empty ?? 'No results') : null;

  useBrowserLayoutEffect(() => {
    // The focus does not leave the field, so the browser does not scroll the list by itself.
    if (open) list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView?.({ block: 'nearest' });
  }, [open, active]);

  const show = (): void => {
    if (open || disabled || readOnly) return;
    setOpen(true);
    setActive(current);
  };
  const close = (): void => {
    setOpen(false);
    setSearch(null);
    setActive(null);
  };
  const [, sync] = useReducer((count: number) => count + 1, 0);
  const restore = useLatest((): void => {
    close();
    setCurrent(defaultValue);
    // The browser may have emptied the field without the state changing.
    sync();
  });
  useEffect(() => {
    const reset = (event: Event): void => {
      if (!input.current || event.target !== input.current.form) return;
      // The browser resets the fields after the event, unless a listener stops it.
      setTimeout(() => {
        if (!event.defaultPrevented) restore.current();
      });
    };
    document.addEventListener('reset', reset, true);
    return () => document.removeEventListener('reset', reset, true);
  }, [input, restore]);

  const choose = (option: ComboboxOption | null): void => {
    close();
    if ((option?.value ?? null) === current) return;
    if (option) known.current.set(option.value, option);
    setCurrent(option?.value ?? null);
    onValueChange?.(option?.value ?? null, option);
  };

  const typed = (event: ChangeEvent<HTMLInputElement>): void => {
    onChange?.(event);
    const text = event.currentTarget.value;
    setSearch(text);
    setOpen(true);
    setActive(null);
    onSearch?.(text);
  };

  const pressed = (event: KeyboardEvent<HTMLInputElement>): void => {
    onKeyDown?.(event);
    if (event.defaultPrevented || event.nativeEvent.isComposing) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (hasModifier(event) && !event.altKey) return;
      event.preventDefault();
      if (!open) return show();
      const next = event.key === 'ArrowDown' ? (at + 1) % reachable.length : at <= 0 ? reachable.length - 1 : at - 1;
      setActive(reachable[next]?.value ?? null);
    } else if (event.key === 'Enter' && open) {
      // With the list open, Enter never sends the form.
      event.preventDefault();
      const option = reachable[at];
      if (option) choose(option);
    } else if (event.key === 'Escape' && open) {
      // A dialog around the field stays open.
      event.preventDefault();
      close();
    }
  };

  const left = (event: FocusEvent<HTMLInputElement>): void => {
    onBlur?.(event);
    // The window lost the focus, not the field: the search goes on when the person comes back.
    if (event.currentTarget.ownerDocument.activeElement === event.currentTarget) return;
    const text = search?.trim();
    if (text === '') return choose(null);
    // Typed in full, it is as good as chosen.
    const exact = text === undefined ? undefined : reachable.find((option) => fold(option.label) === fold(text));
    if (exact) choose(exact);
    else close();
  };

  return (
    <div className="combobox">
      <input
        autoComplete="off"
        {...rest}
        ref={attach}
        className={classes('input', className)}
        type="text"
        role="combobox"
        aria-expanded={open}
        aria-controls={`${id}list`}
        aria-autocomplete="list"
        aria-activedescendant={open && at >= 0 ? `${id}option${shown.indexOf(reachable[at] as ComboboxOption)}` : undefined}
        value={search ?? chosen?.label ?? ''}
        disabled={disabled}
        readOnly={readOnly}
        onChange={typed}
        onKeyDown={pressed}
        onBlur={left}
        onClick={(event) => {
          onClick?.(event);
          show();
        }}
      />
      {name !== undefined && <input type="hidden" name={name} value={current ?? ''} disabled={disabled} />}
      {/* A press on the list must not take the focus out of the field. */}
      <div ref={list} role="listbox" id={`${id}list`} aria-label={labels.list ?? 'Options'} aria-busy={busy || undefined} hidden={!open} onMouseDown={(event) => event.preventDefault()}>
        {shown.map((option, index) => (
          <div
            key={option.value}
            role="option"
            id={`${id}option${index}`}
            aria-selected={option.value === active}
            aria-disabled={option.disabled ? true : undefined}
            onClick={() => {
              if (!option.disabled) choose(option);
            }}
          >
            {option.label}
          </div>
        ))}
        {message !== null && <div role="option" aria-selected={false} aria-disabled>{message}</div>}
      </div>
      <span className="sr-only" role="status">{open ? message : null}</span>
    </div>
  );
});
