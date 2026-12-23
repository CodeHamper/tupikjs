# @tupik/ui-native

Tupik UI for React Native and Expo: the design tokens of [`@tupik/ui`](https://github.com/CodeHamper/tupikjs/tree/main/packages/ui)
as a typed theme, and accessible components built only with `react-native`. It has no runtime dependencies: React and
React Native are peers, and `react-native-svg` is an optional one, for the icons.

The package is in `0.x`: a minor release may change its API, and the changelog lists every change.

- Guide on the site: [tupik.org/docs/ui-native](https://tupik.org/docs/ui-native/), with the components, forms, theme, icons,
  motion, accessibility and reference pages
- Rules for writing screens with it: [AGENTS.md](./AGENTS.md), also exported as `@tupik/ui-native/agents`
- Components, props, accepted values and tokens as data: `@tupik/ui-native/manifest`
- Demo app: [`examples/ui-native-demo`](https://github.com/CodeHamper/tupikjs/tree/main/examples/ui-native-demo)

## Install

```bash
npx expo install @tupik/ui-native react-native-svg react-native-safe-area-context
```

`react-native-svg` is optional: leave it out if the app draws no icons. `react-native-safe-area-context` is the library of
the example below; the package takes any safe-area value through `insets`.

| | Range | Notes |
| --- | --- | --- |
| `react` | `>=19.0.0` | |
| `react-native` | `>=0.81.0` | Developed and tested with 0.88.2 (Expo SDK 58). The New Architecture is needed for shadows (`boxShadow`). |
| `react-native-svg` | `>=15.0.0` | Optional: only for `@tupik/ui-native/icons`. See [Icons](#icons). |

The package is ES modules with an `exports` map, which Metro reads by default since React Native 0.79.

## Use

```tsx
import { useState } from 'react';
import { Button, Input, Screen, ThemeProvider, ToastProvider, useToast } from '@tupik/ui-native';
import { svgIcons } from '@tupik/ui-native/icons';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

export default function App() {
  return (
    <SafeAreaProvider>
      <Root />
    </SafeAreaProvider>
  );
}

function Root() {
  return (
    <ThemeProvider scheme="auto" brand="signal" insets={useSafeAreaInsets()} icons={svgIcons}>
      <ToastProvider>
        <Invite />
      </ToastProvider>
    </ThemeProvider>
  );
}

function Invite() {
  const toast = useToast();
  const [email, setEmail] = useState('');
  return (
    <Screen safeTop>
      <Input label="E-mail" icon="mail" value={email} onChangeText={setEmail} keyboardType="email-address" autoComplete="email" />
      <Button label="Invite" icon="send" variant="primary" onPress={() => toast.show({ title: 'Invitation sent' })} />
    </Screen>
  );
}
```

`insets` is optional and takes the value of any safe-area library: screens, sheets and toasts keep out of that space.

## Theme

`useTheme()` returns the resolved theme: `colors`, `space`, `radius`, `fontSizes`, `shadows`, `motion`, `fonts`, `insets`,
`icons`, `scheme`, `brand`, `locale` and `messages`. `makeStyles` builds a `StyleSheet` from it, once per theme:

```tsx
import { makeStyles } from '@tupik/ui-native';

const useStyles = makeStyles(({ colors, space, radius }) => ({
  row: { padding: space[4], borderRadius: radius.card, backgroundColor: colors.surface },
}));
```

- **Scheme**: `light`, `dark` or `auto` (the system setting, followed live).
- **Brand**: the presets of the web, `signal`, `violet`, `emerald`, `rose`, `ember` and `graphite`. For another brand, pass
  the colours of each scheme in `colors`, and check their contrast: only the presets are tested.
- **Fonts**: the system font by default. Load a family in the app and pass its name in `fonts`: `sans` for the text,
  `display` for the titles (it falls back to `sans`) and `mono` for code.
- **Language**: `messages={ptBRMessages}` and `locale="pt-BR"` translate the few texts the components write.

The tokens are also plain data, with no React: `import { colors, space } from '@tupik/ui-native/tokens'`.

### Where the values come from

`src/generated/tokens.ts` is generated from `packages/ui/ui.config.mjs`, the file the CSS of `@tupik/ui` is built from, and
goes through the same colour resolver as its contrast tests. OKLCH colours become sRGB hex and `rem` becomes dp
(1rem = 16). A test fails when the file is out of date, and another measures the text and control pairs of the
components (4.5:1 and 3:1) in both schemes and in every brand.

```bash
pnpm --filter @tupik/ui-native generate   # after a change in packages/ui/ui.config.mjs or in the props
```

## Icons

`Icon` draws the set of [`@tupik/ui-icons`](https://github.com/CodeHamper/tupikjs/tree/main/packages/ui-icons), and the
other components take a name of it in `icon`:

```tsx
<Icon name="calendar" size="sm" tone="muted" />
<Button label="New order" icon="plus" variant="primary" />
```

React Native has no SVG of its own, so the drawing comes from `react-native-svg`, and the app chooses it:

- `icons={svgIcons}` on `ThemeProvider`, with `svgIcons` from `@tupik/ui-native/icons`. This is the only entry that imports
  `react-native-svg` and the drawings (29 kB before compression).
- Without it, nothing else changes: close, clear, previous, next and the marks of a status are written as a character, and
  the optional icons of the components are left out. An `Icon` or a `Button` that asks for another name is blank, and the
  console says what to install.
- `icons` takes any component with the props of `IconDrawing`, to draw with another library.

The names and paths are generated from the source of `@tupik/ui-icons`. Each icon becomes one path, so one native view.

## Motion

The components move with the `Animated` of React Native, on the native driver (iOS and Android), and stop with the unmount.
With the reduced motion of the system on, everything changes at once; the spinner of the platform keeps turning.
`useReduceMotion()` gives that setting to an animation of your own.

`usePresence` is what `Sheet` and the toasts use: the content stays mounted until its exit ends.

```tsx
const { mounted, progress } = usePresence(open);
return mounted ? <Animated.View style={{ opacity: progress }}>{children}</Animated.View> : null;
```

`usePressScale(to?)` gives the press feedback of `Button` to a control of your own (`to` is the scale while pressed, 0.97 by
default). The handlers go on the `Pressable`, and the style on an `Animated.View` inside it, so the touch area keeps its size:

```tsx
const press = usePressScale();
return (
  <Pressable onPress={open} {...press.handlers} accessibilityRole="button" accessibilityLabel="Open order">
    <Animated.View style={press.style}>
      <Text>Open order</Text>
    </Animated.View>
  </Pressable>
);
```

## Validation with a Standard Schema

`Input` and `DateField` take their error as text, so any [Standard Schema](https://standardschema.dev) works. With the
builders of `@tupik/schema/builders`, the same schema can validate the route on the server and the form in the app:

```tsx
import { useState } from 'react';
import * as s from '@tupik/schema/builders';
import { Button, DateField } from '@tupik/ui-native';

const orderSchema = s.object({ customer: s.string({ min: 1 }), delivery: s.string({ format: 'date' }) });

/** One message for each field, for the `error` prop of a component. */
async function fieldErrors(values: { customer: string; delivery: string }): Promise<Record<string, string>> {
  const result = await orderSchema['~standard'].validate(values);
  return Object.fromEntries(
    (result.issues ?? []).map((issue) => {
      const [first] = issue.path ?? [];
      // A path step is a key, or an object with the key.
      return [typeof first === 'object' ? String(first.key) : String(first ?? ''), issue.message];
    }),
  );
}

export function OrderForm({ customer }: { customer: string }) {
  const [delivery, setDelivery] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  async function submit() {
    setErrors(await fieldErrors({ customer, delivery: delivery ?? '' }));
  }

  return (
    <>
      <DateField label="Delivery" value={delivery} onChange={setDelivery} error={errors['delivery']} />
      <Button label="Book" variant="primary" onPress={submit} />
    </>
  );
}
```

The demo has the complete version, with the path of each issue and the typed client.

## Components

<!-- props:start (generated by `pnpm --filter @tupik/ui-native generate`) -->

### ThemeProvider

| Prop | Type | Default | |
| --- | --- | --- | --- |
| `children` (required) | `ReactNode` |  | Content. |
| `scheme` | `SchemePreference` | `'auto'` | `light`, `dark` or `auto` (the system setting). |
| `brand` | `Brand` | `'signal'` | Brand preset, the same names as `data-brand` on the web. |
| `colors` | `{ readonly [S in ColorScheme]?: Partial<ThemeColors> }` |  | Colours that replace the preset in each scheme, for a brand that is not one of the presets. |
| `fonts` | `Partial<ThemeFonts>` |  | Families already loaded by the app (expo-font, for example). The system font is used without them. |
| `insets` | `Partial<ThemeInsets>` |  | Safe area of the screen. Pass the value of your safe-area library; sheets and toasts keep out of it. |
| `icons` | `IconRenderer` |  | Draws the icons: `svgIcons` of `@tupik/ui-native/icons`, which needs `react-native-svg`. Without it, the components use a text mark for the few icons of their own. |
| `locale` | `string` | `'en-US'` | BCP 47 tag used to format dates. |
| `messages` | `Partial<Messages>` |  | Text the components write by themselves. |

### Text

Text with the type scale and the semantic colours of the theme. Also takes the props of the native `TextProps`.

```tsx
<Text variant="title">Invoices</Text>
```

| Prop | Type | Default | |
| --- | --- | --- | --- |
| `children` | `ReactNode` |  | Content. |
| `variant` | `TextVariant` | `'body'` | Role of the text: `display` once per screen, `title` for a section, `heading` for a block. |
| `tone` | `TextTone` | `'default'` | Semantic colour. |
| `weight` | `'regular' \| 'medium' \| 'semibold' \| 'bold'` |  | Weight, when the one of the variant does not fit. |
| `ref` | `Ref<TextRef>` |  | Ref of the native component. |

### Icon

One icon of the Tupik UI set, in the size of the text and in a colour of the theme.

```tsx
<Icon name="calendar" size="sm" tone="muted" />
```

| Prop | Type | Default | |
| --- | --- | --- | --- |
| `name` (required) | `IconName` |  | Name of the icon, the same as in `@tupik/ui-icons`. |
| `size` | `IconSize \| number` | `'md'` | Side of the icon: a step or a number of dp. It grows with the font size of the system, like the text next to it. |
| `tone` | `TextTone` | `'default'` | Semantic colour, the same names as in `Text`. |
| `color` | `string` |  | Colour of the theme that has no tone, as `colors.onPrimary`. Wins over `tone`. |
| `label` | `string` |  | Accessible name, for an icon that says something no text says. Without it, the icon is hidden from assistive technology. |
| `style` | `StyleProp<ViewStyle>` |  | Style of the outer view: margins, `flex`, `alignSelf`. |

### Button

Action, in five weights and three sizes, with loading and disabled states.

```tsx
<Button label="Save" icon="check" variant="primary" loading={saving} onPress={save} />
```

| Prop | Type | Default | |
| --- | --- | --- | --- |
| `label` (required) | `string` |  | Text of the button and its accessible name. |
| `onPress` | `(event: GestureResponderEvent) => void` |  | Called on press. Not called while `disabled` or `loading`. |
| `variant` | `ButtonVariant` | `'outline'` | Weight of the action. One `primary` per area; `danger` only for what cannot be undone. |
| `size` | `ButtonSize` | `'md'` | Height of the drawing. The touch target is at least 44 dp in every size. |
| `loading` | `boolean` | `false` | Shows a spinner over the label, blocks the press and tells assistive technology the button is busy. |
| `disabled` | `boolean` | `false` | Blocks the press and fades the button. |
| `icon` | `ButtonIcon` |  | Icon before the label, hidden from assistive technology: a name of the set, or a function that draws another one with the colour of the label and a size in dp. |
| `iconRight` | `ButtonIcon` |  | Icon after the label: a direction (`arrow-right`) or something that opens (`chevron-down`). |
| `iconOnly` | `boolean` | `false` | Shows only the icon. `label` stays as the accessible name. |
| `accessibilityHint` | `string` |  | What happens after the press, when the label does not say it. |
| `style` | `StyleProp<ViewStyle>` |  | Style of the touch area: margins, `flex`, `alignSelf`. |
| `testID` | `string` |  | Identifier for tests. |
| `ref` | `Ref<ViewRef>` |  | Ref of the native component. |

### Input

Text field with its label, hint and error. Also takes the props of the native `TextInputProps`.

```tsx
<Input label="E-mail" value={email} onChangeText={setEmail} error={errors.email} keyboardType="email-address" />
```

| Prop | Type | Default | |
| --- | --- | --- | --- |
| `label` (required) | `string` |  | Name of the field, written above the control. A placeholder is not a label. |
| `hint` | `string` |  | Help that stays on screen while the person types. |
| `error` | `string` |  | What is wrong and how to fix it. Its presence is the invalid state. |
| `required` | `boolean` |  | Marks the field as required. |
| `hideLabel` | `boolean` | `false` | Hides the written label, which stays as the accessible name. |
| `disabled` | `boolean` | `false` | Blocks editing and fades the field. |
| `readOnly` | `boolean` | `false` | Shows a value the person can select and copy, but not change. |
| `icon` | `IconName` |  | Icon at the start, for the kind of value: `search`, `mail`, `phone`. |
| `prefix` | `string` |  | Short text before the value, as a currency. Said with the label. |
| `suffix` | `string` |  | Short text after the value, as a unit. Said with the label. |
| `clearable` | `boolean` | `false` | Shows a button that empties the field while it has a value. |
| `loading` | `boolean` | `false` | Shows a spinner at the end, for a check that runs while the person types. |
| `secureTextEntry` | `boolean` | `false` | Hides the text, with a button that shows it. |
| `style` | `StyleProp<ViewStyle>` |  | Style of the whole field, label included. |
| `ref` | `Ref<TextInputRef>` |  | Ref of the native component. |

### Field

Label, hint and error around a control of your own.

```tsx
import { Pressable } from 'react-native';

<Field label="Colour">
  {({ a11y }) => (
    <Pressable
      {...a11y}
      role="button"
      aria-valuetext={colour.name}
      onPress={pickColour}
      style={{ minHeight: 44, backgroundColor: colour.value }}
    />
  )}
</Field>
```

| Prop | Type | Default | |
| --- | --- | --- | --- |
| `label` (required) | `string` |  | Name of the field, written above the control. |
| `hint` | `string` |  | Help that stays on screen while the person types. |
| `error` | `string` |  | What is wrong and how to fix it. Its presence is the invalid state. |
| `required` | `boolean` |  | Marks the field as required. |
| `hideLabel` | `boolean` | `false` | Hides the written label, which stays as the accessible name. Only where the screen already says it. |
| `children` (required) | `(control: { a11y: object; invalid: boolean }) => ReactNode` |  | Draws the control. Spread `a11y` on the native component that takes the focus. |
| `style` | `StyleProp<ViewStyle>` |  | Style of the whole field. |

### DateField

Field for one day, with a calendar in a sheet and limits.

```tsx
<DateField label="Delivery" value={day} onChange={setDay} min="2026-12-22" disabledDays={[0, 6]} />
```

| Prop | Type | Default | |
| --- | --- | --- | --- |
| `label` (required) | `string` |  | Name of the field, written above the control. |
| `value` (required) | `string \| null` |  | Chosen day as `YYYY-MM-DD`, or `null`. The same text an HTML date input uses. |
| `onChange` (required) | `(value: string \| null) => void` |  | Called with the new day, or `null` when cleared. |
| `hint` | `string` |  | Help that stays on screen. |
| `error` | `string` |  | What is wrong and how to fix it. Its presence is the invalid state. |
| `required` | `boolean` |  | Marks the field as required, which also removes the clear button. |
| `placeholder` | `string` |  | Text shown with no value. The default is the "choose a date" message of the theme. |
| `min` | `string` |  | First day that can be chosen (`YYYY-MM-DD`). |
| `max` | `string` |  | Last day that can be chosen (`YYYY-MM-DD`). |
| `disabledDays` | `readonly number[]` |  | Days of the week that cannot be chosen, 0 (Sunday) to 6. |
| `weekStart` | `number` | `0` | First column of the calendar, 0 (Sunday) to 6. |
| `disabled` | `boolean` | `false` | Blocks the field. |
| `renderPicker` | `(props: DatePickerRenderProps) => ReactNode` |  | Replaces the built-in calendar, for example with the date picker of the platform. |
| `style` | `StyleProp<ViewStyle>` |  | Style of the outer view: margins, `flex`, `alignSelf`. |

### Card

Surface that groups one subject, with title, description and actions.

```tsx
<Card title="Basic plan" description="Up to 3 people" footer={<Button label="Choose" />} />
```

| Prop | Type | Default | |
| --- | --- | --- | --- |
| `title` | `string` |  | Title of the card, a heading. |
| `description` | `string` |  | One or two lines under the title. |
| `trailing` | `ReactNode` |  | Drawing or badge at the end of the title row. |
| `children` | `ReactNode` |  | Content. |
| `variant` | `CardVariant` | `'default'` | Surface: `muted` for secondary content, `elevated` for the one card that stands out. |
| `style` | `StyleProp<ViewStyle>` |  | Style of the outer view: margins, `flex`, `alignSelf`. |
| `testID` | `string` |  | Identifier for tests. |
| `onPress` | `() => void` |  | Makes the whole card one button. Do not put another control inside it. |
| `accessibilityLabel` | `string` |  | Accessible name of the pressable card: what it opens. |
| `footer` | `ReactNode` |  | Actions of the card, in a row at the end. |

### Badge

Short status next to what it describes.

```tsx
<Badge label="Paid" tone="success" dot />
```

| Prop | Type | Default | |
| --- | --- | --- | --- |
| `label` (required) | `string` |  | One or two words. The text says the status: the colour only reinforces it. |
| `tone` | `BadgeTone` | `'neutral'` | Meaning of the badge. |
| `dot` | `boolean` | `false` | Dot before the text, for a live status. |
| `icon` | `IconName` |  | Icon before the text, in place of the dot. |
| `style` | `StyleProp<ViewStyle>` |  | Style of the outer view: margins, `flex`, `alignSelf`. |

### Alert

Message in the flow of the screen, with an optional action and close button.

```tsx
<Alert tone="danger" title="Could not load the invoices" action={{ label: "Try again", onPress: reload }} />
```

| Prop | Type | Default | |
| --- | --- | --- | --- |
| `title` (required) | `string` |  | What happened, in one sentence. |
| `children` | `string` |  | Detail and what to do next. |
| `tone` | `StatusTone` | `'info'` | Meaning of the message. |
| `action` | `{ label: string; onPress: () => void }` |  | One action, written as a link. |
| `onDismiss` | `() => void` |  | Shows a close button and is called by it. |
| `live` | `'off' \| 'polite' \| 'assertive'` | `'off'` | How it is announced. `off` for a message that is part of the screen, `polite` for one that appears after an action, `assertive` for an error that stops the person. |
| `style` | `StyleProp<ViewStyle>` |  | Style of the outer view: margins, `flex`, `alignSelf`. |

### Sheet

Content over the screen, from the bottom (`sheet`) or centred (`dialog`).

```tsx
<Sheet open={open} onClose={close} title="Filters" footer={<Button label="Apply" variant="primary" />}>…</Sheet>
```

| Prop | Type | Default | |
| --- | --- | --- | --- |
| `open` (required) | `boolean` |  | Whether it is on screen. |
| `onClose` (required) | `() => void` |  | Called by the close button, the area outside, the Android back button and the escape gesture. |
| `title` (required) | `string` |  | Title and accessible name. |
| `description` | `string` |  | One or two lines under the title. |
| `children` | `ReactNode` |  | Content. |
| `footer` | `ReactNode` |  | Actions, in a row that stays below the content. |
| `presentation` | `'sheet' \| 'dialog'` | `'sheet'` | `sheet` rises from the bottom; `dialog` is centred, for a short decision. |
| `dismissOnBackdrop` | `boolean` | `true` | Whether a press outside closes it. Turn it off when closing loses what the person typed. |
| `scroll` | `boolean` | `true` | Whether the content scrolls. Turn it off when the content is a list that scrolls by itself. |
| `initialFocusRef` | `RefObject<TextInputRef \| null>` |  | Field that takes the focus on opening, with the keyboard. The default is the title, read by the screen reader. |
| `onClosed` | `() => void` |  | Called when it has left the screen. Open another `Sheet` here, not in `onClose`: iOS shows one at a time. |
| `returnFocusRef` | `RefObject<FocusTarget \| null>` |  | Component that gets the focus back after closing: usually the button that opened it. |
| `testID` | `string` |  | Identifier for tests. |

### Tabs

Chooses one view among a few that share the same place.

```tsx
<Tabs label="Period" items={periods} value={period} onChange={setPeriod} variant="segmented" />
```

| Prop | Type | Default | |
| --- | --- | --- | --- |
| `label` (required) | `string` |  | Accessible name of the group: what the tabs choose. |
| `items` (required) | `readonly TabItem<V>[]` |  | The tabs, in order. |
| `value` (required) | `V` |  | Value of the selected tab. |
| `onChange` (required) | `(value: V) => void` |  | Called with the value of the pressed tab. Not called for the selected one. |
| `variant` | `'underline' \| 'segmented'` | `'underline'` | `underline` for the sections of a screen; `segmented` for two to four short options. |
| `children` | `ReactNode` |  | Content of the selected tab. |
| `style` | `StyleProp<ViewStyle>` |  | Style of the outer view: margins, `flex`, `alignSelf`. |

### ToastProvider

Region of the short messages shown by `useToast().show()`.

```tsx
const toast = useToast();
toast.show({ title: "Order sent", action: { label: "Undo", onPress: undo } });
```

| Prop | Type | Default | |
| --- | --- | --- | --- |
| `children` (required) | `ReactNode` |  | Content. |

### Loading

Spinner with text, for a wait with no known shape.

```tsx
<Loading label="Loading invoices…" />
```

| Prop | Type | Default | |
| --- | --- | --- | --- |
| `label` (required) | `string` |  | What is loading, written next to the spinner ("Loading invoices…"). |
| `inline` | `boolean` | `false` | Spinner and text in one line, for a part of the screen. |
| `style` | `StyleProp<ViewStyle>` |  | Style of the outer view: margins, `flex`, `alignSelf`. |

### Skeleton

Place of content whose shape is known: a list, a card, a paragraph.

```tsx
<Skeleton lines={3} />
```

| Prop | Type | Default | |
| --- | --- | --- | --- |
| `width` | `DimensionValue` | `'100%'` | Width, in dp or percent. |
| `height` | `number` | `16` | Height of each line, in dp. |
| `lines` | `number` | `1` | Number of lines. The last of several is shorter, like a paragraph. |
| `radius` | `RadiusName` | `'sm'` | Corner radius of each line. |
| `style` | `StyleProp<ViewStyle>` |  | Style of the outer view: margins, `flex`, `alignSelf`. |

### CommandPalette

Search over the pages and actions of the app, in a sheet.

```tsx
<CommandPalette open={open} onClose={close} title="Go to" searchLabel="Search pages" items={items} onSelect={go} />
```

| Prop | Type | Default | |
| --- | --- | --- | --- |
| `open` (required) | `boolean` |  | Whether it is on screen. |
| `onClose` (required) | `() => void` |  | Called when it closes, after a choice included. |
| `title` (required) | `string` |  | Title and accessible name. |
| `searchLabel` (required) | `string` |  | Label of the search field, also used as its placeholder. |
| `items` (required) | `readonly CommandItem<V>[]` |  | Pages and actions, in the order they are shown. |
| `onSelect` (required) | `(value: V) => void` |  | Called with the value of the chosen item. |
| `loadingText` | `string` |  | Shows a spinner with this text in place of the list, while the items arrive. |
| `emptyText` | `string` |  | Text shown when nothing matches. |
| `returnFocusRef` | `RefObject<FocusTarget \| null>` |  | Component that gets the focus back after closing. |

### Screen

Base of a screen: background, safe area, keyboard, scroll and width on a tablet.

```tsx
<Screen onRefresh={reload} refreshing={loading} footer={<Button label="New order" variant="primary" />}>…</Screen>
```

| Prop | Type | Default | |
| --- | --- | --- | --- |
| `children` | `ReactNode` |  | Content, in a column with 20 dp between its parts. |
| `scroll` | `boolean` | `true` | Whether the content scrolls. Turn it off when it is a list that scrolls by itself. |
| `footer` | `ReactNode` |  | Actions that stay at the bottom, above the keyboard and the system bar. |
| `safeTop` | `boolean` | `false` | Keeps the content out of the status bar. Turn it on when there is no header above the screen. |
| `maxWidth` | `number` | `640` | Largest width of the content, centred on a tablet. |
| `onRefresh` | `() => void` |  | Loads the content again when the person pulls it down. Not on the web, and not with `scroll` off. |
| `refreshing` | `boolean` | `false` | Whether that load is running. |
| `style` | `StyleProp<ViewStyle>` |  | Style of the content: `gap`, padding. |

### ListItem

One row: icon or avatar, title, description, value and an arrow when it opens something.

```tsx
<ListItem icon="bell" title="Notifications" value="On" onPress={open} />
```

| Prop | Type | Default | |
| --- | --- | --- | --- |
| `title` (required) | `string` |  | Text of the row. |
| `description` | `string` |  | Second line. |
| `value` | `string` |  | Short value at the end of the row, as the current choice of a setting. |
| `icon` | `IconName` |  | Icon at the start. |
| `leading` | `ReactNode` |  | Drawing at the start in place of the icon, as an `Avatar`. |
| `trailing` | `ReactNode` |  | Drawing at the end, as a `Badge`. It takes the place of the arrow of a pressable row. |
| `onPress` | `() => void` |  | Makes the whole row one button, with an arrow at the end. Do not put another control inside it. |
| `disabled` | `boolean` | `false` | Blocks the press and fades the row. |
| `accessibilityLabel` | `string` |  | Accessible name of a pressable row. The default is the title, the description and the value: add what `trailing` says. |
| `style` | `StyleProp<ViewStyle>` |  | Style of the outer view: margins, `flex`, `alignSelf`. |

### Divider

Line between two groups, with an optional short text in the middle.

```tsx
<Divider label="or" />
```

| Prop | Type | Default | |
| --- | --- | --- | --- |
| `label` | `string` |  | Short text in the middle of the line ("or"). |
| `style` | `StyleProp<ViewStyle>` |  | Style of the outer view: margins, `flex`, `alignSelf`. |

### Avatar

Picture of a person or of a company, or the initials of the name.

```tsx
<Avatar name="Ana Lima" source={{ uri: photo }} />
```

| Prop | Type | Default | |
| --- | --- | --- | --- |
| `name` (required) | `string` |  | Name of the person or of the company: the accessible name, and the source of the initials. |
| `source` | `ImageSourcePropType` |  | Picture. The initials are shown without it, and when it does not load. |
| `size` | `AvatarSize` | `'md'` | Side of the circle: 32, 40 or 56 dp. |
| `decorative` | `boolean` | `false` | Hides it from assistive technology. Turn it on when the name is written next to it. |
| `style` | `StyleProp<ViewStyle>` |  | Style of the outer view: margins, `flex`, `alignSelf`. |

### Checkbox

One thing to accept or to include, with its description and error.

```tsx
<Checkbox label="Include a card" checked={card} onChange={setCard} />
```

| Prop | Type | Default | |
| --- | --- | --- | --- |
| `checked` (required) | `boolean \| 'mixed'` |  | Whether it is marked. `'mixed'` is for a box over a list where only some are. |
| `onChange` (required) | `(checked: boolean) => void` |  | Called with the new state. A `'mixed'` box becomes marked. |
| `error` | `string` |  | What is wrong and how to fix it. Its presence is the invalid state. |
| `required` | `boolean` |  | Marks the box as required, as the acceptance of the terms. |
| `label` (required) | `string` |  | What is on when it is marked. A press on it counts as a press on the control. |
| `description` | `string` |  | Help under the label. |
| `disabled` | `boolean` | `false` | Blocks the press and fades the control. |
| `style` | `StyleProp<ViewStyle>` |  | Style of the outer view: margins, `flex`, `alignSelf`. |

### Switch

One setting that takes effect at once, with the whole row as the target.

```tsx
<Switch label="Order updates" value={on} onChange={setOn} />
```

| Prop | Type | Default | |
| --- | --- | --- | --- |
| `value` (required) | `boolean` |  | Whether it is on. |
| `onChange` (required) | `(value: boolean) => void` |  | Called with the new state. |
| `label` (required) | `string` |  | What is on when it is marked. A press on it counts as a press on the control. |
| `description` | `string` |  | Help under the label. |
| `disabled` | `boolean` | `false` | Blocks the press and fades the control. |
| `style` | `StyleProp<ViewStyle>` |  | Style of the outer view: margins, `flex`, `alignSelf`. |

### Select

Field for one choice among several, in a sheet, with an optional search.

```tsx
<Select label="Time" options={times} value={time} onChange={setTime} />
```

| Prop | Type | Default | |
| --- | --- | --- | --- |
| `label` (required) | `string` |  | Name of the field, written above the control. |
| `options` (required) | `readonly SelectOption<V>[]` |  | The options, in order. |
| `value` (required) | `V \| null` |  | Value of the chosen option, or `null`. |
| `onChange` (required) | `(value: V) => void` |  | Called with the value of the chosen option. |
| `hint` | `string` |  | Help that stays on screen. |
| `error` | `string` |  | What is wrong and how to fix it. Its presence is the invalid state. |
| `required` | `boolean` |  | Marks the field as required. |
| `placeholder` | `string` |  | Text shown with no value. The default is the "choose an option" message of the theme. |
| `searchLabel` | `string` |  | Label of a search field over the options. Use it from about ten options up. |
| `disabled` | `boolean` | `false` | Blocks the field. |
| `style` | `StyleProp<ViewStyle>` |  | Style of the outer view: margins, `flex`, `alignSelf`. |

### Stepper

Field for a small number, changed one step at a time, with limits.

```tsx
<Stepper label="Quantity" value={quantity} onChange={setQuantity} min={1} max={50} />
```

| Prop | Type | Default | |
| --- | --- | --- | --- |
| `label` (required) | `string` |  | Name of the field, written above the control. |
| `value` (required) | `number` |  | Current number. |
| `onChange` (required) | `(value: number) => void` |  | Called with the new number, inside the limits. |
| `min` | `number` | `0` | Smallest number. |
| `max` | `number` | `Number.POSITIVE_INFINITY` | Largest number. |
| `step` | `number` | `1` | How much each press adds or takes. |
| `format` | `(value: number) => string` |  | Writes the number, with its unit. The default is the format of the theme's locale. |
| `hint` | `string` |  | Help that stays on screen. |
| `error` | `string` |  | What is wrong and how to fix it. Its presence is the invalid state. |
| `disabled` | `boolean` | `false` | Blocks the field. |
| `style` | `StyleProp<ViewStyle>` |  | Style of the outer view: margins, `flex`, `alignSelf`. |

### ProgressBar

Advance of something with a known length, with the label and the value.

```tsx
<ProgressBar label="Uploading photo" value={sent} max={total} />
```

| Prop | Type | Default | |
| --- | --- | --- | --- |
| `label` (required) | `string` |  | What is advancing, written above the bar. |
| `value` (required) | `number` |  | How much is done. A number out of the limits is moved to the nearest one. |
| `max` | `number` | `100` | The value of a full bar. |
| `valueText` | `string` |  | Text of the value, written at the end of the label. The default is the percentage. |
| `hideLabel` | `boolean` | `false` | Hides the label and the value, which stay for assistive technology. |
| `style` | `StyleProp<ViewStyle>` |  | Style of the outer view: margins, `flex`, `alignSelf`. |

### EmptyState

What a list or a screen shows when it is empty or did not load, with the way out.

```tsx
<EmptyState icon="package" title="No orders yet" action={{ label: "Order", onPress: order }} />
```

| Prop | Type | Default | |
| --- | --- | --- | --- |
| `title` (required) | `string` |  | What is missing or what failed, in one sentence. |
| `description` | `string` |  | Why, and what to do now. |
| `icon` | `IconName` |  | Icon over the title. |
| `tone` | `'neutral' \| 'danger'` | `'neutral'` | `danger` for content that did not load. It is announced when it appears. |
| `action` | `{ label: string; onPress: () => void; icon?: IconName }` |  | The way out: create the first item, clear the filter, try again. |
| `style` | `StyleProp<ViewStyle>` |  | Style of the outer view: margins, `flex`, `alignSelf`. |

### Accepted values

- `AvatarSize`: `sm`, `md`, `lg`
- `BadgeTone`: `neutral`, `brand`, `info`, `success`, `warning`, `danger`
- `ButtonSize`: `sm`, `md`, `lg`
- `ButtonVariant`: `outline`, `primary`, `secondary`, `ghost`, `danger`
- `CardVariant`: `default`, `muted`, `elevated`
- `IconSize`: `sm`, `md`, `lg`
- `TextTone`: `default`, `muted`, `subtle`, `primary`, `success`, `warning`, `danger`, `info`, `inverse`
- `TextVariant`: `display`, `title`, `heading`, `body`, `small`, `caption`, `code`
- `StatusTone`: `info`, `success`, `warning`, `danger`
- `SchemePreference`: `auto`, `dark`, `light`
- `Brand`: `ember`, `emerald`, `graphite`, `rose`, `signal`, `violet`

`IconName` has 277 names, the ones of [`@tupik/ui-icons`](https://github.com/CodeHamper/tupikjs/tree/main/packages/ui-icons): the editor completes them, and the manifest lists them in `values.IconName`.

<!-- props:end -->

## Limits

- **One `Sheet` at a time on iOS.** Open the next one in `onClosed`.
- **`Sheet` has no drag to close.** It needs a gesture library to feel right; the button, the area outside, the back button
  and the escape gesture close it.
- **A toast is drawn below an open `Sheet`**, because the native modal is another window. It is still announced on iOS.
- **`DateField` draws its own calendar.** Pass `renderPicker` to use the picker of the platform.
- **On screens narrower than 348 dp**, the days of the calendar are 44 dp tall but less than 44 dp wide (40 at 320 dp).
- **Not yet tried on a device**: VoiceOver, TalkBack, the smoothness of the animations and the keyboard over a sheet or a
  `Screen`. The tests cover the props that reach
  React Native, not what each screen reader says.
- **Android shadows** need Android 9 or later. On older versions the borders separate the surfaces.
- React Native has no invalid state for fields: the error goes into the accessible name.

## License

MIT
