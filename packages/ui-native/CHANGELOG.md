# @tupik/ui-native

## 0.2.4

### Patch Changes

- 7dd3f13: Rewrite the escaping and validation steps flagged by static analysis in the build scripts as single linear passes. `@tupik/ui` escapes utility class names for CSS selectors character by character and now also escapes a backslash; `@tupik/ui-icons` collects the markup left outside well-formed shape elements with one left-to-right scan instead of a global replace; `@tupik/ui-native` escapes props table cells in one pass and keeps a pipe escaped when backslashes precede it. The generated output (CSS, icon files, the ui-native README tables) is byte-identical.

## 0.2.3

### Patch Changes

- 899a1d8: Add 14 common utility and domain icons: `gem`, `apple`, `utensils`, `lightbulb`, `logout`, `heart-pulse`, `stethoscope`, `tooth`, `dumbbell`, `glasses`, `paw`, `pen-signature`, `file-signature` and `graduation-cap`. The package now ships 291 icons across the same 15 categories. Regenerate the `@tupik/ui-native` icon names and paths so the new glyphs are available there as well.

## 0.2.2

### Patch Changes

- d458df3: A toast no longer leaves while the person is on it. Its time stops under a finger, a mouse or the focus, and goes on from where it
  was when they let go, with at least one second left. A new toast above the limit of three makes another one leave instead of the
  one being touched. The props and the options are the same.

## 0.2.1

### Patch Changes

- ac324a1: README: a link to the guide on the site, the install command of the example, complete examples of validation and of
  `usePressScale`, and the `useReduceMotion` hook. No code changed.
- 4034d5e: The example of `Field` in the README and in the manifest shows a control of `react-native` with its import. It used to show a
  `Switch` that reads as the one of this package but takes other props.

## 0.2.0

### Minor Changes

- 5e90bb6: Icons, motion, and components for complete screens.
  
  - **Icons**: `Icon` draws the set of `@tupik/ui-icons`, and `Button`, `Input`, `Tabs`, `Badge`, `ListItem`, `CommandPalette` and `EmptyState` take a name of it. The drawing comes from `react-native-svg`, a new optional peer: pass `icons={svgIcons}`, from `@tupik/ui-native/icons`, to `ThemeProvider`. Without it nothing else changes, and the buttons of the components keep a text mark.
  - **Motion**: `Sheet` and toasts now have an exit, `Tabs` slides its mark and `Button` gives in under the finger. `usePresence` and `usePressScale` do the same for a component of your own. With reduced motion, everything changes at once.
  - **New components**: `Screen`, `ListItem`, `Divider`, `Avatar`, `Checkbox`, `Switch`, `Select`, `Stepper`, `ProgressBar` and `EmptyState`.
  - **Fields**: `Input` has `icon`, `prefix`, `suffix`, `clearable`, `loading`, `readOnly` and a button that shows a password. `DateField` goes to any month of any year and offers today.
  - **`Sheet`** has `initialFocusRef` and `onClosed`. **`CommandPalette`** takes the focus in its search, works with the arrow keys and Enter, and has `loadingText`.
  - **Fixes**: opening a `Sheet` no longer turns an iOS app to portrait; toasts go above the keyboard and keep the ones with an action the longest; `readOnly={false}` no longer unblocks a disabled `Input`; tabs react to the space bar on the web; a `Skeleton` no longer holds `InteractionManager`; and the calendar builds each date formatter once.

## 0.1.0

### Minor Changes

- eb8ab60: First version: Tupik UI for React Native and Expo.
  
  - **Theme**: `ThemeProvider`, `useTheme` and `makeStyles`, with light, dark and system schemes and the six brand presets. The tokens are generated from the configuration of `@tupik/ui`, and the contrast of the pairs the components use is tested in every scheme and brand. `@tupik/ui-native/tokens` has the same values as plain data.
  - **Components**: `Text`, `Button`, `Input`, `Field`, `DateField`, `Card`, `Badge`, `Alert`, `Sheet`, `Tabs`, `ToastProvider` with `useToast`, `Loading`, `Skeleton` and `CommandPalette`. Built only with `react-native`: names, roles, states, announcements, 44 dp targets and reduced motion included.
  - **For tools**: `@tupik/ui-native/manifest` lists the components, props, accepted values and tokens, and `AGENTS.md` has the rules for writing screens.
  
  `react` (19 or later) and `react-native` (0.81 or later) are peer dependencies. There are no other dependencies and no native code.
