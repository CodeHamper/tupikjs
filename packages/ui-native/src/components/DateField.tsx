import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { TOUCH_TARGET, announce, selectedState, webOnly } from '../a11y.js';
import type { ViewRef } from '../a11y.js';
import { addDays, addMonths, clampDate, formatDate, isIsoDate, monthGrid, todayIso, weekday } from '../date.js';
import { makeStyles, useTheme } from '../theme.js';
import { Button } from './Button.js';
import { Field } from './Field.js';
import { GlyphButton } from './GlyphButton.js';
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
  control: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: TOUCH_TARGET,
    paddingHorizontal: space[3],
    borderWidth: 1,
    borderRadius: radius.control,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  invalid: { borderColor: colors.danger },
  pressed: { backgroundColor: colors.surface2 },
  disabled: { opacity: 0.6, backgroundColor: colors.surface2 },
  value: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center' },
  month: { flex: 1, textAlign: 'center' },
  week: { flexDirection: 'row' },
  cell: { flex: 1, minHeight: TOUCH_TARGET, alignItems: 'center', justifyContent: 'center' },
  day: {
    width: 40,
    height: 40,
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
  const { colors, locale, messages } = useTheme();
  const [open, setOpen] = useState(false);
  const controlRef = useRef<ViewRef>(null);
  // A value that is not a day (a half-typed text, a date with time) is shown as no value, instead of breaking the calendar.
  const day = value !== null && isIsoDate(value) ? value : null;
  const start = clampDate(day ?? todayIso(), min, max);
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
          <Pressable
            ref={controlRef}
            role="button"
            {...a11y}
            {...webOnly({ 'aria-label': `${label}: ${text}`, 'aria-haspopup': 'dialog', 'aria-expanded': open })}
            aria-valuetext={text}
            aria-disabled={disabled}
            disabled={disabled}
            onPress={() => setOpen(true)}
            style={({ pressed }) => [
              styles.control,
              invalid && styles.invalid,
              pressed && styles.pressed,
              disabled && styles.disabled,
            ]}
          >
            <Text tone={day === null ? 'subtle' : 'default'} style={styles.value}>
              {text}
            </Text>
            <Text aria-hidden allowFontScaling={false} style={{ color: colors.fgMuted }}>
              ▾
            </Text>
          </Pressable>
          {renderPicker === undefined ? (
            <Sheet
              open={open}
              onClose={close}
              title={label}
              returnFocusRef={controlRef}
              {...(day === null || required
                ? {}
                : {
                    footer: (
                      <Button
                        label={messages.clear}
                        variant="ghost"
                        onPress={() => {
                          onChange(null);
                          close();
                        }}
                      />
                    ),
                  })}
            >
              {/* Mounted with each opening, so it starts at the month of the value. */}
              {open ? (
                <Calendar
                  start={start}
                  value={day}
                  min={min}
                  max={max}
                  disabledDays={disabledDays}
                  weekStart={weekStart}
                  onSelect={select}
                />
              ) : null}
            </Sheet>
          ) : (
            renderPicker({ open, value: start, min, max, onSelect: select, onClose: close })
          )}
        </>
      )}
    </Field>
  );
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

function Calendar({ start, value, min, max, disabledDays = [], weekStart, onSelect }: CalendarProps): ReactNode {
  const styles = useStyles();
  const { colors, locale, messages } = useTheme();
  const [cursor, setCursor] = useState(start);
  const today = todayIso();
  const month = cursor.slice(0, 7);
  const title = formatDate(cursor, locale, { month: 'long', year: 'numeric' });

  const move = (months: number): void => {
    const next = clampDate(addMonths(cursor, months), min, max);
    setCursor(next);
    announce(formatDate(next, locale, { month: 'long', year: 'numeric' }));
  };

  return (
    <View>
      <View style={styles.header}>
        <GlyphButton
          label={messages.previousMonth}
          glyph="‹"
          color={colors.fgMuted}
          disabled={min !== undefined && month <= min.slice(0, 7)}
          onPress={() => move(-1)}
        />
        <Text aria-live="polite" weight="semibold" style={styles.month}>
          {title}
        </Text>
        <GlyphButton
          label={messages.nextMonth}
          glyph="›"
          color={colors.fgMuted}
          disabled={max !== undefined && month >= max.slice(0, 7)}
          onPress={() => move(1)}
        />
      </View>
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
            const blocked = clampDate(day, min, max) !== day || disabledDays.includes(weekday(day));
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
    </View>
  );
}
