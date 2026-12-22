import { memo, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import type { ReactNode, RefObject } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { announce, webOnly } from '../a11y.js';
import type { FocusTarget, TextInputRef } from '../a11y.js';
import type { IconName } from '../icon.js';
import { makeStyles, useTheme } from '../theme.js';
import { Input } from './Field.js';
import { RowContent, useRowStyle } from './ListItem.js';
import { Loading } from './Loading.js';
import { Sheet } from './Sheet.js';
import { Text } from './Text.js';

export interface CommandItem<V extends string = string> {
  /** Identifies the item. */
  value: V;
  /** Text of the item. */
  label: string;
  /** Second line. */
  description?: string;
  /** Icon at the start. */
  icon?: IconName;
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
  /** Shows a spinner with this text in place of the list, while the items arrive. */
  loadingText?: string;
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

const useStyles = makeStyles(({ space }) => ({
  list: { flexShrink: 1, marginHorizontal: -space[2] },
  group: { paddingHorizontal: space[2], paddingTop: space[3], paddingBottom: space[1] },
  empty: { paddingVertical: space[6], textAlign: 'center' },
}));

/** Search over the pages and actions of the app, in a sheet. */
export function CommandPalette<V extends string>(props: CommandPaletteProps<V>): ReactNode {
  const { open, onClose, title, returnFocusRef } = props;
  const input = useRef<TextInputRef>(null);
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={title}
      scroll={false}
      initialFocusRef={input}
      {...(returnFocusRef === undefined ? {} : { returnFocusRef })}
    >
      <Commands {...props} inputRef={input} />
    </Sheet>
  );
}

function Commands<V extends string>({
  items,
  searchLabel,
  onSelect,
  onClose,
  loadingText,
  emptyText,
  inputRef,
}: CommandPaletteProps<V> & { inputRef: RefObject<TextInputRef | null> }): ReactNode {
  const styles = useStyles();
  const { messages } = useTheme();
  const id = useId();
  const [query, setQuery] = useState('');
  // Position of the item the arrow keys are on. -1: none yet, and Enter takes the first.
  const [position, setPosition] = useState(-1);
  const list = useRef<FlatList<CommandItem<V>>>(null);
  const found = useMemo(() => filterCommands(items, query), [items, query]);
  const loading = loadingText !== undefined;
  const status = found.length === 0 ? (emptyText ?? messages.noResults) : messages.results(found.length);

  useEffect(() => {
    if (query !== '' && !loading) announce(status);
  }, [query, status, loading]);

  // The functions of the app are usually new in each render. Read from a ref, they do not draw every row again.
  const choice = useRef<(value: V) => void>(() => undefined);
  useEffect(() => {
    choice.current = (value) => {
      onClose();
      onSelect(value);
    };
  });
  const choose = useCallback((value: V) => choice.current(value), []);

  const move = (step: 1 | -1): void => {
    let next = position + step;
    while (found[next]?.disabled) next += step;
    if (found[next] === undefined) return;
    setPosition(next);
    list.current?.scrollToIndex({ index: next, viewPosition: 0.5, animated: false });
  };
  const active = found[position];

  return (
    <>
      <Input
        ref={inputRef}
        label={searchLabel}
        hideLabel
        icon="search"
        clearable
        placeholder={searchLabel}
        value={query}
        onChangeText={(text) => {
          setQuery(text);
          setPosition(-1);
        }}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="go"
        submitBehavior="submit"
        onSubmitEditing={() => {
          const target = active ?? found.find((item) => !item.disabled);
          if (target !== undefined && !loading && (query !== '' || active !== undefined)) choose(target.value);
        }}
        onKeyPress={(event) => {
          const { key } = event.nativeEvent;
          if (key !== 'ArrowDown' && key !== 'ArrowUp') return;
          event.preventDefault();
          move(key === 'ArrowDown' ? 1 : -1);
        }}
        {...webOnly({ 'aria-activedescendant': active === undefined ? undefined : `${id}-${active.value}` })}
      />
      {loading ? (
        <Loading label={loadingText} />
      ) : (
        <>
          <Text variant="caption" tone="subtle" aria-live="polite" style={found.length === 0 && styles.empty}>
            {status}
          </Text>
          <FlatList
            ref={list}
            style={styles.list}
            data={found}
            extraData={position}
            keyExtractor={(item) => item.value}
            keyboardShouldPersistTaps="handled"
            initialNumToRender={20}
            // A row far down has no measure yet: the list goes near it, and it is drawn there.
            onScrollToIndexFailed={({ index, averageItemLength }) =>
              list.current?.scrollToOffset({ offset: index * averageItemLength, animated: false })
            }
            renderItem={({ item, index }) => (
              <View>
                {item.group !== undefined && item.group !== found[index - 1]?.group ? (
                  <Text variant="caption" weight="semibold" tone="subtle" role="heading" style={styles.group}>
                    {item.group}
                  </Text>
                ) : null}
                <CommandRow id={`${id}-${item.value}`} item={item} active={index === position} onChoose={choose as (value: string) => void} />
              </View>
            )}
          />
        </>
      )}
    </>
  );
}

interface CommandRowProps {
  id: string;
  item: CommandItem;
  active: boolean;
  onChoose: (value: string) => void;
}

/** Each key typed changes the list, but few of its rows. */
const CommandRow = memo(function CommandRow({ id, item, active, onChoose }: CommandRowProps): ReactNode {
  const rowStyle = useRowStyle();
  const { value, label, description, icon, disabled = false } = item;
  return (
    <Pressable
      id={id}
      role="button"
      aria-label={description === undefined ? label : `${label}, ${description}`}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={() => onChoose(value)}
      style={({ pressed }) => rowStyle({ active: active || pressed, disabled })}
    >
      <RowContent
        title={label}
        {...(description === undefined ? {} : { description })}
        {...(icon === undefined ? {} : { icon })}
      />
    </Pressable>
  );
});
