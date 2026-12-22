# AGENTS.md: how to write screens with @tupik/ui-native

Instructions for coding agents, and for people, that write React Native and Expo screens with this package.
Copy this file to the root of the project, or point the instructions of the editor to
`node_modules/@tupik/ui-native/AGENTS.md`. Props, accepted values and tokens, as data:
`node_modules/@tupik/ui-native/dist/manifest.json` (`@tupik/ui-native/manifest`).

This is not the CSS package. There are no classes, no `className` and no CSS variables here. For the web, use `@tupik/ui`.

## 1. Before writing

1. The root of the app has `ThemeProvider` and, inside it, `ToastProvider`. `insets` gets the value of the safe-area library.
2. Read the entry of each component you will use in the manifest. **Do not invent a prop, a variant or a token**: strict
   TypeScript rejects them, so run `tsc --noEmit` before delivering.

## 2. Order of preference

1. **A component of this package**: it brings colour, space, states and accessibility.
2. **`View` with `makeStyles`**, using only tokens of the theme.
3. **`Field` around a native control** (`Switch`, a slider), when there is no component for it.
4. Another library, only if nothing above solves it.

## 3. Which component

| Need | Use | Not |
| --- | --- | --- |
| Any text | `Text` with `variant` and `tone` | `Text` of `react-native` with a size and a colour |
| An action | `Button` | A `Pressable` with a text |
| Text, number, search | `Input` | `TextInput` with a label next to it |
| A day | `DateField` | `Input` with a mask, except for a birth date |
| A control without a component | `Field` | A loose label |
| An item or a block | `Card` | Card inside a card |
| State of an item | `Badge` | A coloured dot alone |
| A message that stays | `Alert` | A toast |
| The result of an action | `ToastProvider` and `useToast()` | `Alert` of `react-native` |
| Detail, filters, short choice | `Sheet` | A sheet inside a sheet |
| A decision | `Sheet` with `presentation="dialog"` | A sheet with a long form |
| Views in the same place | `Tabs` | The main navigation, which belongs to the router |
| Wait with a known shape | `Skeleton` | A spinner in the middle of the list |
| Wait with no known shape | `Loading` | `ActivityIndicator` with no text |
| Wait of an action | `Button` with `loading` | Covering the whole screen |
| Many destinations | `CommandPalette` | The only way to an action |

## 4. Design rules

- **One `variant="primary"` per area** (screen, card, sheet). The others are `outline` (the default), `secondary` or `ghost`.
  `danger` only for what cannot be undone, after a `dialog` that says what will be lost.
- **Colours only from `theme.colors`.** Never a hex, `rgb()` or a named colour. A pair is a background with its text:
  `primary` with `onPrimary`, `danger` with `onDanger`, `inverse` with `onInverse`, `successSoft` with `successFg`.
- **Space only from `theme.space`** (`space[4]` is 16), radius from `theme.radius`, shadow from `theme.shadows`. Prefer
  `gap` to margins: 16 inside a group, 24 or more between groups.
- **Hierarchy**: one `display` per screen, `title` for sections, `heading` for blocks. At most three sizes per block.
- **Real content**: specific texts, numbers and dates in the format of the person (`theme.locale`). No lorem ipsum, and no
  emoji as an icon.
- **Every list and form has its states**: empty (what to do now), waiting, error (what happened and "try again").
- **Do not build styles inside the render**: `makeStyles` outside the component, once per theme.

## 5. Accessibility

What the components already do: role, name, state, targets of 44 dp, announcements, focus on opening a sheet, reduced
motion. What is left to the screen:

- `label` says what the field is; the placeholder is only an example. `error` says how to fix it.
- A pressable `Card` has an `accessibilityLabel` with what it opens, and no other control inside.
- `returnFocusRef` on a `Sheet` gets the ref of the button that opened it.
- `live="polite"` on an `Alert` that appears after an action; `live="assertive"` only for an error that stops the person.
- A region that shows `Skeleton` has `aria-busy` and an `aria-label`.
- Never turn `allowFontScaling` off, and never fix the height of something with text: use `minHeight`.
- Decorative animation of your own checks `theme.motion.reduced`.

## 6. Data and forms

- Validate with a Standard Schema (`schema['~standard'].validate(values)`) and give each field its first message. Use the
  same schema as the route when the server is Tupik.
- `DateField` holds `YYYY-MM-DD` or `null`, never a `Date`: a day has no time zone.
- On submit: `loading` on the button, then a toast for success or an `Alert` above the form for a failure of the request.

## 7. Example

```tsx
import { useState } from 'react';
import { ScrollView } from 'react-native';
import { Alert, Button, DateField, Input, Text, makeStyles, useToast } from '@tupik/ui-native';

const useStyles = makeStyles(({ colors, space }) => ({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: space[4], gap: space[4] },
}));

export function NewDelivery({ send }: { send: (order: { name: string; day: string }) => Promise<void> }) {
  const styles = useStyles();
  const toast = useToast();
  const [name, setName] = useState('');
  const [day, setDay] = useState<string | null>(null);
  const [state, setState] = useState<'idle' | 'sending' | 'failed'>('idle');
  const [checked, setChecked] = useState(false);

  async function submit() {
    setChecked(true);
    if (name === '' || day === null) return;
    setState('sending');
    try {
      await send({ name, day });
      setState('idle');
      toast.show({ title: 'Delivery booked' });
    } catch {
      setState('failed');
    }
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text variant="display">New delivery</Text>
      {state === 'failed' ? <Alert tone="danger" live="assertive" title="The delivery was not booked. Try again." /> : null}
      <Input
        label="Customer"
        value={name}
        onChangeText={setName}
        error={checked && name === '' ? 'Type the name of the customer.' : undefined}
      />
      <DateField
        label="Day"
        value={day}
        onChange={setDay}
        disabledDays={[0, 6]}
        error={checked && day === null ? 'Choose a weekday.' : undefined}
      />
      <Button label="Book delivery" variant="primary" loading={state === 'sending'} onPress={submit} />
    </ScrollView>
  );
}
```

## 8. Checklist

1. `tsc --noEmit` passes with `strict`.
2. No colour, size or space outside the theme.
3. One primary action per area.
4. Empty, waiting and error states where there is data.
5. Light and dark checked, and the largest font size of the system.
6. The screen was walked through once with VoiceOver or TalkBack.
