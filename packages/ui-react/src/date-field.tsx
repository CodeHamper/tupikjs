import { forwardRef, useEffect, useId, useReducer, useRef, useState, type ChangeEvent, type ComponentPropsWithoutRef, type KeyboardEvent } from 'react';
import { addDays, addMonths, clampDate, formatDate, monthGrid, today, weekday } from './dates.js';
import { classes, useBrowserLayoutEffect, useFormReset, useSharedRef } from './internal.js';

export interface DateFieldLabels {
  /** Name of the button and of the calendar, before the label of the field. Default: `Choose date`. */
  readonly choose?: string | undefined;
  /** Default: `Previous month`. */
  readonly previous?: string | undefined;
  /** Default: `Next month`. */
  readonly next?: string | undefined;
  /** The browser shows it for a blocked day typed by hand. Default: `This date is not available.` */
  readonly unavailable?: string | undefined;
}

export interface DateFieldProps extends Omit<ComponentPropsWithoutRef<'input'>, 'type' | 'value' | 'defaultValue' | 'min' | 'max'> {
  /** `YYYY-MM-DD`, or an empty text, when the application keeps it. */
  readonly value?: string | undefined;
  readonly defaultValue?: string | undefined;
  /** An empty text while the date is not complete. */
  readonly onValueChange?: ((value: string) => void) | undefined;
  readonly min?: string | undefined;
  readonly max?: string | undefined;
  /** Days of the week that cannot be chosen; 0 is Sunday. */
  readonly disabledDays?: readonly number[] | undefined;
  /** Dates that cannot be chosen, as `YYYY-MM-DD`. */
  readonly disabledDates?: readonly string[] | undefined;
  /** The first day of the week; 0, the default, is Sunday. */
  readonly weekStart?: number | undefined;
  /** Language of the calendar. Default: the nearest `lang` in the page. */
  readonly lang?: string | undefined;
  readonly labels?: DateFieldLabels | undefined;
}

/** Writes a value as the person would: React listens to the event and compares with the last value it wrote itself. */
function writeDate(input: HTMLInputElement, iso: string): void {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, iso);
  for (const type of ['input', 'change']) input.dispatchEvent(new Event(type, { bubbles: true }));
}

/**
 * The native date field with the calendar of Tupik UI, all of it in the component tree: `@tupik/ui/js` has no part in it. The
 * `<input type="date">` keeps the value, takes typing and checks `min` and `max`. Without the popover API, and on the server, it is
 * the field of the browser.
 */
export const DateField = forwardRef<HTMLInputElement, DateFieldProps>(function DateField(
  { value, defaultValue, onValueChange, disabledDays = [], disabledDates = [], weekStart = 0, lang, labels = {}, className, disabled, onChange, ...rest },
  ref,
) {
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const [input, attach] = useSharedRef(ref);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  /** The name of the field, once the browser can open a calendar for it. */
  const [field, setField] = useState<string | null>(null);
  /** The day with the focus of the keyboard; the calendar shows its month. `null` is closed. */
  const [cursor, setCursor] = useState<string | null>(null);
  const [language, setLanguage] = useState('en');
  const onTop = useRef(false);
  const focusDay = useRef(false);
  const wasOpen = useRef(false);
  const flagged = useRef(false);
  const [, sync] = useReducer((count: number) => count + 1, 0);

  const isOff = (iso: string): boolean => disabledDays.includes(weekday(iso)) || disabledDates.includes(iso);
  const clamp = (iso: string): string => clampDate(iso, rest.min || '0001-01-01', rest.max || '9999-12-31');

  useBrowserLayoutEffect(() => {
    const element = input.current;
    if (!element || typeof element.showPopover !== 'function') return;
    setField(element.labels?.[0]?.textContent?.trim() ?? element.getAttribute('aria-label') ?? '');
  }, []);

  // A blocked day typed by hand is an error of the field, as a date out of `min` and `max` is.
  const check = (element: HTMLInputElement): void => {
    const off = element.value !== '' && isOff(element.value);
    if (off || flagged.current) element.setCustomValidity(off ? (labels.unavailable ?? 'This date is not available.') : '');
    flagged.current = off;
  };
  useBrowserLayoutEffect(() => {
    if (input.current) check(input.current);
  });

  // `preact/compat` clears the field on a reset without rendering the controlled value again; the sync renders it,
  // and the layout effect above checks the date again.
  useFormReset(input, () => {
    sync();
  });

  // On the top layer neither a dialog nor a scrolling area cuts the calendar, and its place is for us to work out.
  const placeNear = (anchor: HTMLElement, calendar: HTMLElement): void => {
    const around = anchor.getBoundingClientRect();
    const { offsetWidth: width, offsetHeight: height } = calendar;
    const below = around.bottom + 6;
    const above = around.top - 6 - height;
    calendar.style.top = `${below + height > innerHeight && above >= 0 ? above : below}px`;
    calendar.style.left = `${Math.max(8, Math.min(around.left, innerWidth - width - 8))}px`;
  };

  const open = cursor !== null;
  useBrowserLayoutEffect(() => {
    const [anchor, calendar] = [box.current, panel.current];
    if (!open || !anchor || !calendar) return;
    const place = (): void => placeNear(anchor, calendar);
    calendar.showPopover();
    onTop.current = true;
    place();
    document.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    return () => {
      document.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
    };
  }, [open]);
  useBrowserLayoutEffect(() => {
    if (cursor !== null && focusDay.current) panel.current?.querySelector<HTMLElement>('.calendar-day[tabindex="0"]')?.focus();
    focusDay.current = false;
  }, [cursor]);

  // Esc and a press outside close the popover without asking.
  const drawn = field !== null;
  useEffect(() => {
    const element = panel.current;
    if (!element) return;
    const toggled = (event: Event): void => {
      if ((event as ToggleEvent).newState !== 'closed') return;
      onTop.current = false;
      const inside = element.contains(document.activeElement);
      setCursor(null);
      if (inside) button.current?.focus();
    };
    element.addEventListener('toggle', toggled);
    return () => element.removeEventListener('toggle', toggled);
  }, [drawn]);

  const goTo = (iso: string): void => {
    const next = clamp(iso);
    // At `min` or `max` nothing moves and nothing renders: the request must not wait for the month buttons.
    focusDay.current = next !== cursor;
    setCursor(next);
  };
  const close = (): void => {
    const inside = panel.current?.contains(document.activeElement) ?? false;
    if (onTop.current) panel.current?.hidePopover();
    onTop.current = false;
    setCursor(null);
    if (inside) button.current?.focus();
  };
  const toggle = (): void => {
    const element = input.current;
    // The press already closed it: the click that follows must not open it again.
    if (wasOpen.current || open) {
      wasOpen.current = false;
      return close();
    }
    if (!element || element.readOnly || element.matches(':disabled')) return;
    setLanguage(lang ?? (element.closest('[lang]')?.getAttribute('lang') || 'en'));
    goTo(element.value || today());
  };
  const choose = (iso: string): void => {
    if (isOff(iso) || clamp(iso) !== iso) return;
    if (input.current && input.current.value !== iso) writeDate(input.current, iso);
    close();
    button.current?.focus();
  };

  const moveDay = (event: KeyboardEvent<HTMLTableElement>, cursor: string): void => {
    const side = getComputedStyle(event.currentTarget).direction === 'rtl' ? -1 : 1;
    const column = (weekday(cursor) - weekStart + 7) % 7;
    const moves: Readonly<Record<string, () => string>> = {
      ArrowLeft: () => addDays(cursor, -side),
      ArrowRight: () => addDays(cursor, side),
      ArrowUp: () => addDays(cursor, -7),
      ArrowDown: () => addDays(cursor, 7),
      Home: () => addDays(cursor, -column),
      End: () => addDays(cursor, 6 - column),
      PageUp: () => addMonths(cursor, event.shiftKey ? -12 : -1),
      PageDown: () => addMonths(cursor, event.shiftKey ? 12 : 1),
    };
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    goTo(move());
  };
  // Tab goes round the month buttons and the day: the calendar covers the page, so the focus does not go there.
  const pressed = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
      return;
    }
    if (event.key !== 'Tab') return;
    event.preventDefault();
    const stops = [...event.currentTarget.querySelectorAll<HTMLElement>('.calendar-nav, .calendar-day[tabindex="0"]')];
    const at = stops.findIndex((stop) => stop === document.activeElement);
    (event.shiftKey ? stops.at(at < 1 ? -1 : at - 1) : stops[(at + 1) % stops.length])?.focus();
  };

  const name = [labels.choose ?? 'Choose date', field].filter(Boolean).join(': ');
  const now = open ? today() : '';
  return (
    <div ref={box} className="date-field">
      <input
        {...rest}
        {...(value === undefined ? { defaultValue } : { value })}
        ref={attach}
        className={classes('input', className)}
        type="date"
        lang={lang}
        disabled={disabled}
        onChange={(event: ChangeEvent<HTMLInputElement>) => {
          check(event.currentTarget);
          onChange?.(event);
          onValueChange?.(event.currentTarget.value);
          // Preact puts a refused value back only when it renders.
          if (value !== undefined) sync();
        }}
      />
      {drawn && (
        <>
          <button
            ref={button}
            className="date-field-button"
            type="button"
            aria-label={name}
            aria-haspopup="dialog"
            aria-expanded={open}
            aria-controls={`${id}calendar`}
            disabled={disabled}
            onPointerDown={() => {
              wasOpen.current = onTop.current;
            }}
            onClick={toggle}
          />
          {/* It can take the focus, so a click on an empty area does not take the keyboard out of here. */}
          <div ref={panel} className="calendar" popover="auto" role="dialog" id={`${id}calendar`} aria-label={name} tabIndex={-1} onKeyDown={pressed}>
            {cursor !== null && (
              <>
                <div className="calendar-header">
                  <button className="calendar-nav" type="button" data-dir="-1" aria-label={labels.previous ?? 'Previous month'} onClick={() => setCursor(clamp(addMonths(cursor, -1)))} />
                  <p className="calendar-title" id={`${id}title`} aria-live="polite">{formatDate(cursor, language, { month: 'long', year: 'numeric' })}</p>
                  <button className="calendar-nav" type="button" data-dir="1" aria-label={labels.next ?? 'Next month'} onClick={() => setCursor(clamp(addMonths(cursor, 1)))} />
                </div>
                <table className="calendar-grid" role="grid" aria-labelledby={`${id}title`} onKeyDown={(event) => moveDay(event, cursor)}>
                  <thead>
                    <tr>
                      {/* January 1, 2023 was a Sunday. */}
                      {Array.from({ length: 7 }, (_, i) => addDays('2023-01-01', (i + weekStart) % 7)).map((day) => (
                        <th key={day} scope="col" abbr={formatDate(day, language, { weekday: 'long' })}>{formatDate(day, language, { weekday: 'narrow' })}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {monthGrid(cursor, weekStart).map((week, index) => (
                      <tr key={index}>
                        {week.map((day, place) => (
                          <td key={place} role="gridcell" aria-selected={day === '' ? undefined : day === input.current?.value}>
                            {day !== '' && (
                              <button
                                className="calendar-day"
                                type="button"
                                data-date={day}
                                tabIndex={day === cursor ? 0 : -1}
                                aria-label={formatDate(day, language, { dateStyle: 'full' })}
                                aria-current={day === now ? 'date' : undefined}
                                aria-disabled={isOff(day) || clamp(day) !== day ? true : undefined}
                                onClick={() => choose(day)}
                              >
                                {Number(day.slice(8))}
                              </button>
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
});
