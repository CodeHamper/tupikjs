import { useEffect, useMemo, useState } from 'react';
import type { ReactNode, RefObject } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { TOUCH_TARGET, announce } from '../a11y.js';
import type { FocusTarget } from '../a11y.js';
import { makeStyles, useTheme } from '../theme.js';
import { Input } from './Field.js';
import { Sheet } from './Sheet.js';
import { Text } from './Text.js';

export interface CommandItem<V extends string = string> {
  /** Identifies the item. */
  value: V;
  /** Text of the item. */
  label: string;
  /** Second line. */
  description?: string;
  /** Heading the item goes under. Items of a group must be next to each other. */
  group?: string;
  /** Other words that find the item. */
  keywords?: string;
  /** Keeps the item in the list, faded and with no press. */
  disabled?: boolean;
}

export interface CommandPaletteProps<V extends string = string> {
  /** Whether it is on screen. */
  open: boolean;
  /** Called when it closes, after a choice included. */
  onClose: () => void;
  /** Title and accessible name. */
  title: string;
  /** Label of the search field, also used as its placeholder. */
  searchLabel: string;
  /** Pages and actions, in the order they are shown. */
  items: readonly CommandItem<V>[];
  /** Called with the value of the chosen item. */
  onSelect: (value: V) => void;
  /** Text shown when nothing matches. */
  emptyText?: string;
  /** Component that gets the focus back after closing. */
  returnFocusRef?: RefObject<FocusTarget | null>;
}

const fold = (text: string): string => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Items where every word of the search appears, whatever the case, the accents and the order. */
export function filterCommands<V extends string>(items: readonly CommandItem<V>[], query: string): readonly CommandItem<V>[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return items;
  return items.filter((item) => {
    const text = fold([item.label, item.description, item.group, item.keywords].filter(Boolean).join(' '));
    return words.every((word) => text.includes(word));
  });
}

const useStyles = makeStyles(({ colors, space, radius }) => ({
  list: { flexShrink: 1, marginHorizontal: -space[2] },
  group: { paddingHorizontal: space[2], paddingTop: space[3], paddingBottom: space[1] },
  item: {
    minHeight: TOUCH_TARGET,
    justifyContent: 'center',
    paddingHorizontal: space[2],
    paddingVertical: space[2],
    borderRadius: radius.md,
  },
  pressed: { backgroundColor: colors.surface2 },
  disabled: { opacity: 0.5 },
  empty: { paddingVertical: space[6], textAlign: 'center' },
}));

/** Search over the pages and actions of the app, in a sheet. */
export function CommandPalette<V extends string>(props: CommandPaletteProps<V>): ReactNode {
  const { open, onClose, title, returnFocusRef } = props;
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={title}
      scroll={false}
      {...(returnFocusRef === undefined ? {} : { returnFocusRef })}
    >
      {/* Mounted with each opening, so the search starts empty. */}
      {open ? <Commands {...props} /> : null}
    </Sheet>
  );
}

function Commands<V extends string>({
  items,
  searchLabel,
  onSelect,
  onClose,
  emptyText,
}: CommandPaletteProps<V>): ReactNode {
  const styles = useStyles();
  const { messages } = useTheme();
  const [query, setQuery] = useState('');
  const found = useMemo(() => filterCommands(items, query), [items, query]);
  const status = found.length === 0 ? (emptyText ?? messages.noResults) : messages.results(found.length);

  useEffect(() => {
    if (query !== '') announce(status);
  }, [query, status]);

  return (
    <>
      <Input
        label={searchLabel}
        hideLabel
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
      <FlatList
        style={styles.list}
        data={found}
        keyExtractor={(item) => item.value}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={20}
        renderItem={({ item, index }) => {
          const disabled = item.disabled ?? false;
          return (
            <View>
              {item.group !== undefined && item.group !== found[index - 1]?.group ? (
                <Text variant="caption" weight="semibold" tone="subtle" role="heading" style={styles.group}>
                  {item.group}
                </Text>
              ) : null}
              <Pressable
                role="button"
                aria-label={item.description === undefined ? item.label : `${item.label}, ${item.description}`}
                aria-disabled={disabled}
                disabled={disabled}
                onPress={() => {
                  onClose();
                  onSelect(item.value);
                }}
                style={({ pressed }) => [styles.item, pressed && styles.pressed, disabled && styles.disabled]}
              >
                <Text variant="small" weight="medium">
                  {item.label}
                </Text>
                {item.description === undefined ? null : (
                  <Text variant="caption" tone="muted">
                    {item.description}
                  </Text>
                )}
              </Pressable>
            </View>
          );
        }}
      />
    </>
  );
}
