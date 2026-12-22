import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { TOUCH_TARGET, announce, selectedState } from '../a11y.js';
import type { ViewRef } from '../a11y.js';
import { addDays, addMonths, clampDate, formatDate, isIsoDate, monthGrid, todayIso, weekday } from '../date.js';
import { makeStyles, useTheme } from '../theme.js';
import { Button } from './Button.js';
import { Field } from './Field.js';
import { FieldButton } from './FieldButton.js';
import { Icon } from './Icon.js';
import { IconButton } from './IconButton.js';
import { Sheet } from './Sheet.js';
import { Text } from './Text.js';

/** What a replacement for the built-in calendar receives. */
export interface DatePickerRenderProps {
  open: boolean;
  /** Chosen day (`YYYY-MM-DD`), or the day the picker should start at. */
  value: string;
  min: string | undefined;
  max: string | undefined;
  /** Sets the value and closes. A day out of the limits is moved to the nearest one. */
  onSelect: (value: string) => void;
  /** Closes without a choice. */
  onClose: () => void;
}

export interface DateFieldProps {
  /** Name of the field, written above the control. */
  label: string;
  /** Chosen day as `YYYY-MM-DD`, or `null`. The same text an HTML date input uses. */
  value: string | null;
  /** Called with the new day, or `null` when cleared. */
  onChange: (value: string | null) => void;
  /** Help that stays on screen. */
  hint?: string | undefined;
  /** What is wrong and how to fix it. Its presence is the invalid state. */
  error?: string | undefined;
  /** Marks the field as required, which also removes the clear button. */
  required?: boolean | undefined;
  /** Text shown with no value. The default is the "choose a date" message of the theme. */
  placeholder?: string;
  /** First day that can be chosen (`YYYY-MM-DD`). */
  min?: string | undefined;
  /** Last day that can be chosen (`YYYY-MM-DD`). */
  max?: string | undefined;
  /** Days of the week that cannot be chosen, 0 (Sunday) to 6. */
  disabledDays?: readonly number[];
  /** First column of the calendar, 0 (Sunday) to 6. */
  weekStart?: number;
  /** Blocks the field. */
  disabled?: boolean;
  /** Replaces the built-in calendar, for example with the date picker of the platform. */
  renderPicker?: (props: DatePickerRenderProps) => ReactNode;
  style?: StyleProp<ViewStyle>;
}

const useStyles = makeStyles(({ colors, space, radius }) => ({
  header: { flexDirection: 'row', alignItems: 'center' },
  month: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[1],
    minHeight: TOUCH_TARGET,
    borderRadius: radius.control,
  },
  months: { flexDirection: 'row', flexWrap: 'wrap' },
  monthCell: {
    width: '33.33%',
    minHeight: space[14],
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.control,
  },
  blocked: { opacity: 0.5 },
  footerSpace: { flex: 1 },
  week: { flexDirection: 'row' },
  cell: { flex: 1, minHeight: TOUCH_TARGET, alignItems: 'center', justifyContent: 'center' },
  day: {
    minWidth: 40,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
    borderRadius: radius.control,
  },
  today: { borderColor: colors.borderStrong },
  dayPressed: { backgroundColor: colors.surface2 },
  selected: { backgroundColor: colors.primary, borderColor: colors.primary },
  selectedText: { color: colors.onPrimary },
  blockedText: { textDecorationLine: 'line-through' },
}));

/** Field for one day, with a calendar in a sheet. Drawn in JavaScript, so it is the same on every platform. */
export function DateField({
  label,
  value,
  onChange,
  hint,
  error,
  required,
  placeholder,
  min,
  max,
  disabledDays,
  weekStart = 0,
  disabled = false,
  renderPicker,
  style,
}: DateFieldProps): ReactNode {
  const styles = useStyles();
  const { locale, messages } = useTheme();
  const [open, setOpen] = useState(false);
  const controlRef = useRef<ViewRef>(null);
  // A value that is not a day (a half-typed text, a date with time) is shown as no value, instead of breaking the calendar.
  const day = value !== null && isIsoDate(value) ? value : null;
  const today = todayIso();
  const start = clampDate(day ?? today, min, max);
  const canClear = day !== null && !required;
  const canChooseToday = !isBlocked(today, min, max, disabledDays);
  const text = day === null ? (placeholder ?? messages.chooseDate) : formatDate(day, locale, { dateStyle: 'long' });

  const close = (): void => setOpen(false);
  const select = (next: string): void => {
    onChange(isIsoDate(next) ? clampDate(next, min, max) : null);
    close();
  };

  return (
    <Field label={label} hint={hint} error={error} required={required} style={style}>
      {({ a11y, invalid }) => (
        <>
          <FieldButton
            ref={controlRef}
            a11y={a11y}
            label={label}
            text={text}
            empty={day === null}
            invalid={invalid}
            disabled={disabled}
            open={open}
            icon="calendar"
            onPress={() => setOpen(true)}
          />
          {renderPicker === undefined ? (
            <Sheet
              open={open}
              onClose={close}
              title={label}
              returnFocusRef={controlRef}
              {...(canClear || canChooseToday
                ? {
                    footer: (
                      <>
                        {canClear ? (
                          <Button
                            label={messages.clear}
                            variant="ghost"
                            onPress={() => {
                              onChange(null);
                              close();
                            }}
                          />
                        ) : null}
                        <View style={styles.footerSpace} />
                        {canChooseToday ? <Button label={messages.today} onPress={() => select(today)} /> : null}
                      </>
                    ),
                  }
                : {})}
            >
              <Calendar
                start={start}
                value={day}
                min={min}
                max={max}
                disabledDays={disabledDays}
                weekStart={weekStart}
                onSelect={select}
              />
            </Sheet>
          ) : (
            renderPicker({ open, value: start, min, max, onSelect: select, onClose: close })
          )}
        </>
      )}
    </Field>
  );
}

function isBlocked(day: string, min?: string, max?: string, disabledDays: readonly number[] = []): boolean {
  return clampDate(day, min, max) !== day || disabledDays.includes(weekday(day));
}

interface CalendarProps {
  start: string;
  value: string | null;
  min: string | undefined;
  max: string | undefined;
  disabledDays: readonly number[] | undefined;
  weekStart: number;
  onSelect: (value: string) => void;
}

function Calendar({ start, value, min, max, disabledDays, weekStart, onSelect }: CalendarProps): ReactNode {
  const styles = useStyles();
  const { colors, locale, messages } = useTheme();
  const [cursor, setCursor] = useState(start);
  const [choosingMonth, setChoosingMonth] = useState(false);
  const month = cursor.slice(0, 7);
  const year = cursor.slice(0, 4);
  const step = choosingMonth ? 12 : 1;
  const nameOf = (iso: string): string =>
    formatDate(iso, locale, choosingMonth ? { year: 'numeric' } : { month: 'long', year: 'numeric' });
  const title = nameOf(cursor);
  const size = choosingMonth ? 4 : 7;

  const move = (months: number): void => {
    const next = clampDate(addMonths(cursor, months), min, max);
    setCursor(next);
    announce(nameOf(next));
  };

  return (
    <View>
      <View style={styles.header}>
        <IconButton
          label={choosingMonth ? messages.previousYear : messages.previousMonth}
          icon="chevron-left"
          color={colors.fgMuted}
          disabled={min !== undefined && cursor.slice(0, size) <= min.slice(0, size)}
          onPress={() => move(-step)}
        />
        <Pressable
          role="button"
          aria-label={`${title}, ${messages.chooseMonth}`}
          aria-expanded={choosingMonth}
          onPress={() => setChoosingMonth(!choosingMonth)}
          style={({ pressed }) => [styles.month, pressed && styles.dayPressed]}
        >
          <Text aria-live="polite" weight="semibold">
            {title}
          </Text>
          <Icon name="chevron-down" size="sm" tone="muted" />
        </Pressable>
        <IconButton
          label={choosingMonth ? messages.nextYear : messages.nextMonth}
          icon="chevron-right"
          color={colors.fgMuted}
          disabled={max !== undefined && cursor.slice(0, size) >= max.slice(0, size)}
          onPress={() => move(step)}
        />
      </View>
      {choosingMonth ? (
        <View style={styles.months}>
          {Array.from({ length: 12 }, (_, index) => {
            const first = `${year}-${String(index + 1).padStart(2, '0')}-01`;
            const selected = first.slice(0, 7) === month;
            const blocked = (min !== undefined && first.slice(0, 7) < min.slice(0, 7)) || (max !== undefined && first.slice(0, 7) > max.slice(0, 7));
            return (
              <Pressable
                key={first}
                role="button"
                aria-label={formatDate(first, locale, { month: 'long', year: 'numeric' })}
                {...selectedState(selected)}
                aria-disabled={blocked}
                disabled={blocked}
                onPress={() => {
                  setCursor(clampDate(first, min, max));
                  setChoosingMonth(false);
                }}
                style={({ pressed }) => [
                  styles.monthCell,
                  pressed && styles.dayPressed,
                  selected && styles.selected,
                  blocked && styles.blocked,
                ]}
              >
                <Text variant="small" weight={selected ? 'semibold' : 'regular'} style={selected && styles.selectedText}>
                  {formatDate(first, locale, { month: 'short' })}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : (
        <Days {...{ cursor, value, min, max, disabledDays, weekStart, onSelect }} />
      )}
    </View>
  );
}

function Days({ cursor, value, min, max, disabledDays, weekStart, onSelect }: Omit<CalendarProps, 'start'> & { cursor: string }): ReactNode {
  const styles = useStyles();
  const { locale } = useTheme();
  const today = todayIso();
  return (
    <>
      {/* The label of each day already says its weekday. 2023-01-01 was a Sunday. */}
      <View aria-hidden style={styles.week}>
        {Array.from({ length: 7 }, (_, index) => (
          <View key={index} style={styles.cell}>
            <Text variant="caption" tone="subtle">
              {formatDate(addDays('2023-01-01', (index + weekStart) % 7), locale, { weekday: 'short' })}
            </Text>
          </View>
        ))}
      </View>
      {monthGrid(cursor, weekStart).map((week, row) => (
        <View key={row} style={styles.week}>
          {week.map((day, column) => {
            if (day === null) return <View key={column} style={styles.cell} />;
            const selected = day === value;
            const blocked = isBlocked(day, min, max, disabledDays);
            return (
              <Pressable
                key={column}
                role="button"
                aria-label={formatDate(day, locale, { dateStyle: 'full' })}
                {...selectedState(selected)}
                aria-disabled={blocked}
                disabled={blocked}
                onPress={() => onSelect(day)}
                style={styles.cell}
              >
                {({ pressed }) => (
                  <View
                    style={[
                      styles.day,
                      day === today && styles.today,
                      pressed && styles.dayPressed,
                      selected && styles.selected,
                    ]}
                  >
                    <Text
                      variant="small"
                      weight={selected || day === today ? 'semibold' : 'regular'}
                      tone={blocked ? 'subtle' : 'default'}
                      style={[selected && styles.selectedText, blocked && styles.blockedText]}
                    >
                      {Number(day.slice(8))}
                    </Text>
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>
      ))}
    </>
  );
}
