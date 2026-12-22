import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode, RefObject } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { announce, pressOnSpace } from '../a11y.js';
import type { TextInputRef, ViewRef } from '../a11y.js';
import type { IconName } from '../icon.js';
import { makeStyles, useTheme } from '../theme.js';
import { filterCommands } from './CommandPalette.js';
import { Field, Input } from './Field.js';
import { FieldButton } from './FieldButton.js';
import { Icon } from './Icon.js';
import { RowContent, useRowStyle } from './ListItem.js';
import { Sheet } from './Sheet.js';
import { Text } from './Text.js';

export interface SelectOption<V extends string = string> {
  /** Identifies the option. */
  value: V;
  /** Text of the option. */
  label: string;
  /** Second line. */
  description?: string;
  /** Icon at the start. */
  icon?: IconName;
  /** Keeps the option in the list, faded and with no press. */
  disabled?: boolean;
}

export interface SelectProps<V extends string = string> {
  /** Name of the field, written above the control. */
  label: string;
  /** The options, in order. */
  options: readonly SelectOption<V>[];
  /** Value of the chosen option, or `null`. */
  value: V | null;
  /** Called with the value of the chosen option. */
  onChange: (value: V) => void;
  /** Help that stays on screen. */
  hint?: string | undefined;
  /** What is wrong and how to fix it. Its presence is the invalid state. */
  error?: string | undefined;
  /** Marks the field as required. */
  required?: boolean | undefined;
  /** Text shown with no value. The default is the "choose an option" message of the theme. */
  placeholder?: string;
  /** Label of a search field over the options. Use it from about ten options up. */
  searchLabel?: string;
  /** Blocks the field. */
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

const useStyles = makeStyles(({ space }) => ({
  list: { flexShrink: 1, marginHorizontal: -space[2] },
  empty: { paddingVertical: space[6], textAlign: 'center' },
}));

/** One choice among several, in a sheet. */
export function Select<V extends string>({
  label,
  options,
  value,
  onChange,
  hint,
  error,
  required,
  placeholder,
  searchLabel,
  disabled = false,
  style,
}: SelectProps<V>): ReactNode {
  const { messages } = useTheme();
  const [open, setOpen] = useState(false);
  const controlRef = useRef<ViewRef>(null);
  const searchRef = useRef<TextInputRef>(null);
  const chosen = options.find((option) => option.value === value);
  return (
    <Field label={label} hint={hint} error={error} required={required} style={style}>
      {({ a11y, invalid }) => (
        <>
          <FieldButton
            ref={controlRef}
            a11y={a11y}
            label={label}
            text={chosen?.label ?? placeholder ?? messages.chooseOption}
            empty={chosen === undefined}
            invalid={invalid}
            disabled={disabled}
            open={open}
            icon="chevron-down"
            onPress={() => setOpen(true)}
          />
          <Sheet
            open={open}
            onClose={() => setOpen(false)}
            title={label}
            scroll={false}
            returnFocusRef={controlRef}
            {...(searchLabel === undefined ? {} : { initialFocusRef: searchRef })}
          >
            <Options
              label={label}
              options={options}
              value={value}
              searchLabel={searchLabel}
              searchRef={searchRef}
              onSelect={(next) => {
                setOpen(false);
                if (next !== value) onChange(next);
              }}
            />
          </Sheet>
        </>
      )}
    </Field>
  );
}

interface OptionsProps<V extends string> {
  label: string;
  options: readonly SelectOption<V>[];
  value: V | null;
  searchLabel: string | undefined;
  searchRef: RefObject<TextInputRef | null>;
  onSelect: (value: V) => void;
}

function Options<V extends string>({ label, options, value, searchLabel, searchRef, onSelect }: OptionsProps<V>): ReactNode {
  const styles = useStyles();
  const rowStyle = useRowStyle();
  const { messages } = useTheme();
  const [query, setQuery] = useState('');
  const found = useMemo(() => filterCommands(options, query), [options, query]);
  const status = found.length === 0 ? messages.noResults : messages.results(found.length);
  useEffect(() => {
    if (query !== '') announce(status);
  }, [query, status]);
  return (
    <>
      {searchLabel === undefined ? null : (
        <>
          <Input
            ref={searchRef}
            label={searchLabel}
            hideLabel
            icon="search"
            clearable
            placeholder={searchLabel}
            value={query}
            onChangeText={setQuery}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
          />
          <Text variant="caption" tone="subtle" aria-live="polite" style={found.length === 0 && styles.empty}>
            {status}
          </Text>
        </>
      )}
      <View role="radiogroup" aria-label={label} style={styles.list}>
        <FlatList
          data={found}
          extraData={value}
          keyExtractor={(option) => option.value}
          keyboardShouldPersistTaps="handled"
          initialNumToRender={20}
          renderItem={({ item }) => {
            const checked = item.value === value;
            const disabled = item.disabled ?? false;
            const press = (): void => {
              if (!disabled) onSelect(item.value);
            };
            return (
              <Pressable
                role="radio"
                aria-label={item.description === undefined ? item.label : `${item.label}, ${item.description}`}
                aria-checked={checked}
                aria-disabled={disabled}
                disabled={disabled}
                onPress={press}
                {...pressOnSpace(press)}
                style={({ pressed }) => rowStyle({ active: checked || pressed, disabled })}
              >
                <RowContent
                  title={item.label}
                  trailing={checked ? <Icon name="check" tone="primary" /> : undefined}
                  {...(item.description === undefined ? {} : { description: item.description })}
                  {...(item.icon === undefined ? {} : { icon: item.icon })}
                />
              </Pressable>
            );
          }}
        />
      </View>
    </>
  );
}
